# 🌱 KrishiHaat – Agricultural Harvest Marketplace

KrishiHaat is a collaborative agricultural marketplace designed to bring buyers, farmers, and platform administrators together in one place. Buyers can explore upcoming harvests, pre-order fresh agricultural products, make secure payments, and track their orders. Farmers and operators can publish harvest batches, manage inventory, and fulfill customer orders, while admins oversee crops, users, operator verification, transactions, and platform activities.

With real-time inventory management and an AI-powered harvest assistant, KrishiHaat aims to make agricultural trading more accessible, transparent, and efficient.

## 🔗 Live Links

- **Live Website:** [https://krishihaat-v1.vercel.app](https://krishihaat-v1.vercel.app)
- **GitHub Repository:** [https://github.com/badrulalambd/krishihaat](https://github.com/badrulalambd/krishihaat)

## ✨ Key Features

- **Role-Based Authentication:** Separate access for Buyers, Operators, and Admins.
- **Harvest Marketplace:** Browse, search, filter, and sort available harvest batches.
- **Pre-Order System:** Reserve agricultural products before harvest.
- **Secure Payments:** Stripe Checkout integration using test mode.
- **Inventory Management:** Real-time availability and inventory reservation to prevent overselling.
- **Buyer Dashboard:** Manage orders, payment history, and profile.
- **Operator Dashboard:** Create harvest batches, manage listings, and fulfill orders.
- **Admin Dashboard:** Manage crops, users, operators, batches, and transactions.
- **AI Harvest Assistant:** Gemini-powered chatbot for discovering available harvests.
- **Image Uploads:** Cloudinary integration for crop and harvest images.
- **Responsive Design:** Optimized for desktop, tablet, and mobile devices.

## 🛠️ Technologies Used

### Frontend
- Next.js (App Router)
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Better Auth
- Framer Motion
- Recharts
- Sonner
- Lucide React

### Backend
- Node.js
- Express.js
- JavaScript (ES6+)
- MongoDB
- Mongoose
- Better Auth
- JWT (Jose)
- Stripe
- Google Gemini API
- Cloudinary
- Zod
- Helmet
- Express Rate Limit

## 📂 Project Structure

```text
krishihaat/
│
├── client/                         # Next.js frontend
│   ├── public/                     # Static assets
│   ├── src/
│   │   ├── app/
│   │   │   ├── (public)/           # Public website pages
│   │   │   ├── (auth)/             # Login and registration
│   │   │   ├── (dashboard)/        # Role-based dashboards
│   │   │   ├── api/                # Next.js API routes
│   │   │   ├── layout.tsx
│   │   │   └── globals.css
│   │   ├── components/             # Reusable components
│   │   ├── hooks/                  # Custom React hooks
│   │   └── lib/                    # Utilities and configurations
│   ├── .env.local
│   └── package.json
│
├── server/                         # Express.js backend
│   ├── src/
│   │   ├── config/                 # Database and service configurations
│   │   ├── middlewares/            # Authentication and authorization
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── crop/
│   │   │   ├── batch/
│   │   │   ├── order/
│   │   │   ├── payment/
│   │   │   ├── user/
│   │   │   ├── admin/
│   │   │   └── chat/
│   │   ├── utils/                  # Shared utilities
│   │   ├── app.js
│   │   └── server.js
│   ├── .env
│   └── package.json
│
├── .gitignore
└── README.md
```

## 📄 Main Application Pages

### Public Pages
| Page | Route |
|---|---|
| Homepage | `/` |
| Browse Batches | `/batches` |
| Batch Details | `/batches/[id]` |
| About | `/about` |
| How It Works | `/how-it-works` |
| AI Assistant | `/ai-assistant` |
| Login | `/login` |
| Registration | `/register` |

### Buyer Dashboard
| Page | Route |
|---|---|
| Overview | `/dashboard` |
| My Orders | `/dashboard/orders` |
| Payment History | `/dashboard/payments` |
| Profile | `/dashboard/profile` |

### Operator Dashboard
| Page | Route |
|---|---|
| Overview | `/operator/dashboard` |
| Add a Batch | `/operator/dashboard/batches/new` |
| My Batches | `/operator/dashboard/batches` |
| Profile | `/operator/dashboard/profile` |

### Admin Dashboard
| Page | Route |
|---|---|
| Overview | `/admin/dashboard` |
| Manage Crops | `/admin/dashboard/crops` |
| Manage Users | `/admin/dashboard/users` |
| All Batches | `/admin/dashboard/batches` |
| Transactions | `/admin/dashboard/transactions` |
| Profile | `/admin/dashboard/profile` |

## ⚙️ Installation and Local Setup

### Prerequisites

- Node.js 20.9 or later
- npm
- MongoDB Atlas or local MongoDB
- Stripe account (Test Mode)
- Google Gemini API key
- Cloudinary account
- Google OAuth credentials

### 1. Clone the Repository

```bash
git clone https://github.com/badrulalambd/krishihaat.git

cd krishihaat
```

### 2. Configure the Backend

Navigate to the server folder and install dependencies:

```bash
cd server
npm install
```

Create a `.env` file inside the `server` folder:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000

MONGODB_URI=your_mongodb_connection_string
MONGODB_DB=krishihaat

STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
STRIPE_CURRENCY=bdt

GEMINI_API_KEY=your_gemini_api_key
GEMINI_API_MODEL=your_gemini_model

JWT_ISSUER=http://localhost:3000
JWT_AUDIENCE=http://localhost:3000

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

Start the backend:

```bash
npm run dev
```

Backend URL: `http://localhost:5000`

### 3. Configure the Frontend

Open another terminal and navigate to the client folder:

```bash
cd client
npm install
```

Create a `.env.local` file inside the `client` folder:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000

BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=your_better_auth_secret

MONGODB_URI=your_mongodb_connection_string

NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key

GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

Start the frontend:

```bash
npm run dev
```

Frontend URL: `http://localhost:3000`

### 4. Configure Stripe Webhooks

For local payment testing, install the [Stripe CLI](https://docs.stripe.com/stripe-cli).

Forward the required Stripe Checkout events to:

```text
http://localhost:5000/api/payments/webhook
```

Use the webhook signing secret provided by Stripe CLI as `STRIPE_WEBHOOK_SECRET` in `server/.env`.

## 👥 User Roles

| Role | Responsibilities |
|---|---|
| Buyer | Explore harvests, place pre-orders, make payments, and track orders. |
| Operator | Publish harvest batches, manage inventory, and fulfill orders. |
| Admin | Manage crops, users, operators, batches, and transactions. |

## 🔐 Security

- Role-based access control (RBAC)
- JWT-based API authentication
- Protected dashboard routes
- Server-side request validation
- Secure Stripe webhook verification
- Server-side payment and inventory validation
- Environment-based secret management

## 👨‍💻 Author

**Badrul Alam**

Full-Stack Web Developer | MERN Stack & Next.js

- GitHub: [badrulalambd](https://github.com/badrulalambd)

---

⭐ If you find this project interesting, consider giving the repository a star!
