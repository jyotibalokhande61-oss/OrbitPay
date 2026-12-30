# Orbit Pay Pro

A local fintech portfolio project for investigating suspicious payments. Can a wallet stop a questionable transfer, explain the decision and let an authorized reviewer resolve it without charging the sender twice?

See **START-HERE.txt** for Windows setup. Docker Desktop builds the UI and Java service, starts MySQL, FastAPI and Mailpit, and exposes the application on http://localhost:8081. Docker creates a separate named database volume. The original project can stay on port 8080.

## Five-minute presentation

1. Enter the seeded customer demo. Show the animated card, monthly cash flow, assistant and weekly estimates. The six seeded handles are public test identities. New registrations receive INR 100,000 of simulated funds and start with empty activity.
2. From a new account, send INR 500 to anaya and INR 75,000 to kabir. Open each receipt to compare model contributions. The classifier may vary with time and previous attempts. A pending request does not reserve or move funds.
3. In a separate browser profile log in as admin. Open Reviews and inspect a payment. Freeze the sender from Customers. Approval now fails. Unfreeze and decide the case. A rejected payment never credits its recipient. Approved transfers post once after another balance check. Review the action under Audit.
4. Receive produces a PNG containing an internal Orbit handle. Save another customer's code and use Scan QR to upload the image. Confirm the recipient and amount. No UPI deep link or live camera stream is required.
5. Use Activity or Reports to filter by ID, note, reference, status and month. PDF exports use the filtered records, including clearly marked unposted requests. Calendar calculations use India time. Check the account in another window to see automatic refresh after committed changes.

## Structure

- backend/ui contains the React dashboard, Tailwind and custom CSS, Framer Motion, Three.js card, jsQR, QRCode and PDF exports. Vite creates static assets in the Docker build stage. A CSS gradient remains when WebGL is unavailable.
- backend/src/main/java/com/example/banking contains Java 21, Spring Boot, JWT access checks, OTP login, wallet transactions, audit actions and Razorpay checkout. Events.java broadcasts only a refresh signal over WebSocket. The client reads its authorized view again.
- backend/src/main/resources/schema.sql creates wallets, payment records, audit events and test checkout orders. Monetary values are integer paise. The payment reference is a unique retry key. Row locks and a single database transaction keep debits and credits together. The reference implementation is a wallet simulation, not a regulated double-entry accounting system.
- ml-service contains Python and FastAPI. Scoring failures stop transfers. A 64-tree random forest uses amount, local hour and prior outgoing attempts within an hour. Labels follow synthetic high-value, overnight and velocity rules with random noise. A score of 50 or higher triggers review. Isolation Forest supplies an independent outlier indicator. Exact interventional SHAP values for all eight feature subsets use 64 background samples and explain the model score, not causation.
- The admin model panel reports precision, recall, missed flags and false alarms from a 1,000-row synthetic holdout. Segments use K-means on log-transformed outgoing count and total, ordered by spending. XGBoost uses four rolling weeks and synthetic training series. It shows an illustrative estimate after three active weeks. No claim of real-world accuracy is made.
- Ask Orbit matches six read-only intents using character TF-IDF. The browser computes answers from the current account. It cannot move money, provide financial advice or answer arbitrary questions.

## API and checks

Open http://localhost:8081/swagger-ui/index.html for the API inventory. The UI handles the HTTP-only cookie and X-Orbit-Request header. POST calls require application/json and X-Orbit-Request: 1. Use the integration script for authenticated examples.

- POST /api/register, /api/login, /api/otp, /api/logout
- GET /api/state and /api/analytics return role-specific data
- POST /api/pay and /api/ask serve customers
- POST /api/manage accepts id and action (freeze, unfreeze, approve, reject) for the administrator
- GET /api/checkout and POST /api/checkout/orders, /verify and /refresh/{order} support test merchant payments

From the project directory:

    node ui-test.mjs
    node checkout-test.cjs
    docker compose exec model python checks.py
    py integration.py

The last check needs Python 3, a running stack and the generated .env. It creates a fresh fictional customer, two posted demo payments and audit entries. Avoid concurrent admin logins during the test. No real funds or external payment requests are involved.

## Boundaries

For local demonstration only. Keep ports bound to localhost. OTP messages go to a shared Mailpit test inbox on 8025, never to real email or SMS. Anyone with local access can read those codes. Sign-in JWTs last 30 minutes and expire on server restart. Sign-out clears the browser cookie. No central token revocation, public deployment hardening, identity verification or production fraud monitoring is included. Demo credentials, the local inbox and public sample profiles are unsuitable for real users. Use disposable passwords.

The optional Razorpay test checkout is a separate merchant simulation. It verifies the signature and checks provider status, IDs, amount and currency before displaying success. Check status manually if the callback is lost. It cannot link a bank, transfer UPI funds or change wallet balances. Protect .env and Docker container settings. Never publish a folder containing credentials.

Troubleshooting: wait for Docker to finish starting, check ports 8081 and 8025, run docker compose ps, then docker compose logs --tail 40 app model. If your network blocks Docker downloads, retry on a permitted connection. Stop.cmd preserves the database. Startup needs internet for the first build and for optional checkout.
