// Package paymentgcp implements the external (GCP-hosted) eBee Shop payment
// authority. It stores known sessions and their allowed source IPs in
// Firestore so it can scale horizontally without losing session awareness.
//
// Routes:
//
//	GET    /health                          — health check
//	POST   /api/admin/sessions              — register a session (PSK-protected)
//	DELETE /api/admin/sessions/{sessionId}  — remove a session  (PSK-protected)
//	GET    /api/admin/sessions              — list sessions      (PSK-protected)
//	POST   /api/payment/authorize           — authorize a payment (X-Session)
package paymentgcp

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math/rand"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/GoogleCloudPlatform/functions-framework-go/functions"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

func init() {
	functions.HTTP("PaymentGCP", handler)
}

// ─── Config ───────────────────────────────────────────────────────────────────

var (
	adminKey            = envOr("ADMIN_KEY", "hive-admin-secret")
	firestoreProject    = os.Getenv("GCP_PROJECT")
	firestoreCollection = envOr("FIRESTORE_COLLECTION", "ebee-shop-payment-sessions")
)

// ─── Firestore client (lazy, singleton) ───────────────────────────────────────

var (
	clientOnce sync.Once
	clientVal  *firestore.Client
	clientErr  error
)

func fsClient(ctx context.Context) (*firestore.Client, error) {
	clientOnce.Do(func() {
		project := firestoreProject
		if project == "" {
			project = firestore.DetectProjectID
		}
		clientVal, clientErr = firestore.NewClient(ctx, project)
	})
	return clientVal, clientErr
}

// ─── Types ────────────────────────────────────────────────────────────────────

type session struct {
	AllowedIP    string    `firestore:"allowedIp"    json:"allowedIp"`
	RegisteredAt time.Time `firestore:"registeredAt" json:"registeredAt"`
}

type registerReq struct {
	SessionID string `json:"sessionId"`
	AllowedIP string `json:"allowedIp"`
}

type authorizeReq struct {
	Amount   float64 `json:"amount"`
	OrderID  string  `json:"orderId"`
	Currency string  `json:"currency"`
}

// ─── Router ───────────────────────────────────────────────────────────────────

func handler(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimRight(r.URL.Path, "/")

	switch {
	case r.Method == http.MethodGet && path == "/health":
		writeJSON(w, http.StatusOK, map[string]any{
			"status":  "ok",
			"service": "payment-gcp",
		})

	case r.Method == http.MethodPost && path == "/api/admin/sessions":
		if !checkAdmin(w, r) {
			return
		}
		registerSession(w, r)

	case r.Method == http.MethodDelete && strings.HasPrefix(path, "/api/admin/sessions/"):
		if !checkAdmin(w, r) {
			return
		}
		id := strings.TrimPrefix(path, "/api/admin/sessions/")
		deleteSession(w, r, id)

	case r.Method == http.MethodGet && path == "/api/admin/sessions":
		if !checkAdmin(w, r) {
			return
		}
		listSessions(w, r)

	case r.Method == http.MethodPost && path == "/api/payment/authorize":
		authorize(w, r)

	default:
		writeJSON(w, http.StatusNotFound, map[string]any{
			"error":   "Not Found",
			"message": fmt.Sprintf("No route for %s %s", r.Method, path),
		})
	}
}

// ─── Middleware helpers ───────────────────────────────────────────────────────

func checkAdmin(w http.ResponseWriter, r *http.Request) bool {
	if r.Header.Get("X-Admin-Key") != adminKey {
		writeJSON(w, http.StatusUnauthorized, map[string]any{
			"error":   "Unauthorized",
			"message": "The Royal Guard requires proper credentials. Provide X-Admin-Key header.",
		})
		return false
	}
	return true
}

func clientIP(r *http.Request) string {
	if fwd := r.Header.Get("X-Forwarded-For"); fwd != "" {
		return strings.TrimSpace(strings.Split(fwd, ",")[0])
	}
	return r.RemoteAddr
}

// ─── Handlers ─────────────────────────────────────────────────────────────────

func registerSession(w http.ResponseWriter, r *http.Request) {
	var req registerReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.SessionID == "" || req.AllowedIP == "" {
		writeJSON(w, http.StatusBadRequest, map[string]any{
			"error":   "Bad Request",
			"message": "Both sessionId and allowedIp are required.",
		})
		return
	}

	ctx := r.Context()
	cli, err := fsClient(ctx)
	if err != nil {
		serverError(w, "firestore client", err)
		return
	}

	s := session{AllowedIP: req.AllowedIP, RegisteredAt: time.Now().UTC()}
	if _, err := cli.Collection(firestoreCollection).Doc(req.SessionID).Set(ctx, s); err != nil {
		serverError(w, "firestore set", err)
		return
	}

	log.Printf("[Admin] Session registered: %s → %s", req.SessionID, req.AllowedIP)
	writeJSON(w, http.StatusCreated, map[string]any{
		"message":   "Session registered with the Hive Treasury.",
		"sessionId": req.SessionID,
		"allowedIp": req.AllowedIP,
	})
}

func deleteSession(w http.ResponseWriter, r *http.Request, id string) {
	ctx := r.Context()
	cli, err := fsClient(ctx)
	if err != nil {
		serverError(w, "firestore client", err)
		return
	}

	doc := cli.Collection(firestoreCollection).Doc(id)
	snap, err := doc.Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			writeJSON(w, http.StatusNotFound, map[string]any{
				"error":   "Not Found",
				"message": fmt.Sprintf("Session %q is not known to the Hive.", id),
			})
			return
		}
		serverError(w, "firestore get", err)
		return
	}
	if !snap.Exists() {
		writeJSON(w, http.StatusNotFound, map[string]any{
			"error":   "Not Found",
			"message": fmt.Sprintf("Session %q is not known to the Hive.", id),
		})
		return
	}

	if _, err := doc.Delete(ctx); err != nil {
		serverError(w, "firestore delete", err)
		return
	}

	log.Printf("[Admin] Session removed: %s", id)
	writeJSON(w, http.StatusOK, map[string]any{
		"message":   "Session removed from the Hive Treasury.",
		"sessionId": id,
	})
}

func listSessions(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	cli, err := fsClient(ctx)
	if err != nil {
		serverError(w, "firestore client", err)
		return
	}

	iter := cli.Collection(firestoreCollection).Documents(ctx)
	defer iter.Stop()

	out := []map[string]any{}
	for {
		snap, err := iter.Next()
		if errors.Is(err, iterator.Done) {
			break
		}
		if err != nil {
			serverError(w, "firestore list", err)
			return
		}
		var s session
		if err := snap.DataTo(&s); err != nil {
			log.Printf("[Admin] Skipping malformed session %s: %v", snap.Ref.ID, err)
			continue
		}
		out = append(out, map[string]any{
			"sessionId":    snap.Ref.ID,
			"allowedIp":    s.AllowedIP,
			"registeredAt": s.RegisteredAt,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{"sessions": out})
}

func authorize(w http.ResponseWriter, r *http.Request) {
	sessionID := r.Header.Get("X-Session")
	ip := clientIP(r)

	if sessionID == "" {
		log.Printf("[Payment] Rejected: no X-Session header from %s", ip)
		writeJSON(w, http.StatusBadRequest, map[string]any{
			"authorized": false,
			"error":      "Missing X-Session header",
			"message":    "🐝 The Hive Treasury requires a session identifier. Who are you, stranger bee?",
		})
		return
	}

	ctx := r.Context()
	cli, err := fsClient(ctx)
	if err != nil {
		serverError(w, "firestore client", err)
		return
	}

	snap, err := cli.Collection(firestoreCollection).Doc(sessionID).Get(ctx)
	if err != nil && status.Code(err) != codes.NotFound {
		serverError(w, "firestore get", err)
		return
	}
	if err != nil || !snap.Exists() {
		log.Printf("[Payment] Rejected: unknown session %q from %s", sessionID, ip)
		writeJSON(w, http.StatusForbidden, map[string]any{
			"authorized": false,
			"error":      "Unknown session",
			"message":    "🚫 The Queen does not recognize this hive. Session not registered.",
		})
		return
	}

	var s session
	if err := snap.DataTo(&s); err != nil {
		serverError(w, "firestore decode", err)
		return
	}

	if s.AllowedIP != "*" && s.AllowedIP != ip {
		log.Printf("[Payment] Rejected: IP mismatch for session %q: expected %s, got %s", sessionID, s.AllowedIP, ip)
		writeJSON(w, http.StatusForbidden, map[string]any{
			"authorized": false,
			"error":      "IP not authorized",
			"message":    "🚫 The Royal Guard does not recognize your hive address. Access denied.",
		})
		return
	}

	var req authorizeReq
	_ = json.NewDecoder(r.Body).Decode(&req) // body is optional

	txID := fmt.Sprintf("HIVE-%d-%s", time.Now().UnixMilli(), randomToken(6))
	log.Printf("[Payment] Authorized: session=%q order=%q amount=%v txn=%s ip=%s", sessionID, req.OrderID, req.Amount, txID, ip)

	currency := req.Currency
	if currency == "" {
		currency = "honey"
	}
	orderID := req.OrderID
	if orderID == "" {
		orderID = "unknown"
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"authorized":    true,
		"transactionId": txID,
		"message":       "👑 The Queen has reviewed your request and grants approval. May your honey flow abundantly!",
		"details": map[string]any{
			"amount":         req.Amount,
			"currency":       currency,
			"orderId":        orderID,
			"approvedBy":     "Her Royal Majesty, Queen Bee",
			"hiveTimestamp":  time.Now().UTC().Format(time.RFC3339),
			"gcpTransaction": txID,
		},
	})
}

// ─── Utilities ────────────────────────────────────────────────────────────────

func writeJSON(w http.ResponseWriter, code int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(body)
}

func serverError(w http.ResponseWriter, where string, err error) {
	log.Printf("[ERR] %s: %v", where, err)
	writeJSON(w, http.StatusInternalServerError, map[string]any{
		"error":   "Internal Server Error",
		"message": "The Hive Treasury encountered an unexpected error.",
	})
}

func envOr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

const tokenAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

func randomToken(n int) string {
	b := make([]byte, n)
	for i := range b {
		b[i] = tokenAlphabet[rand.Intn(len(tokenAlphabet))]
	}
	return string(b)
}
