# 🌱 KrishiHaat – Agricultural Harvest Marketplace

KrishiHaat is a full-stack agricultural marketplace that connects farmers and verified operators directly with buyers. Buyers can explore upcoming harvests, pre-order fresh agricultural products, make secure payments, and track their orders.

## 🔗 Live Links

- **Live Website:** https://krishihaat-v1.vercel.app
- **GitHub Repository:** https://github.com/badrulalambd/krishihaat.git

## ✨ Key Features

- **Role-Based Authentication:** Separate access and dashboards for Buyers, Operators, and Admins.
- **Harvest Marketplace:** Browse, search, filter, and sort available harvest batches.
- **Pre-Order System:** Reserve agricultural products before their harvest date.
- **Secure Payments:** Integrated Stripe Checkout for test-mode transactions.
- **Inventory Management:** Real-time availability and inventory reservation to prevent overselling.
- **Operator Dashboard:** Create and manage harvest batches and fulfill customer orders.
- **Admin Dashboard:** Manage crops, users, operators, batches, and transactions.
- **AI Harvest Assistant:** Gemini-powered chatbot that helps buyers discover available harvests.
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
│   │   │   │   ├── page.tsx        # Homepage
│   │   │   │   ├── about/          # About page
│   │   │   │   ├── batches/        # Marketplace and batch details
│   │   │   │   ├── how-it-works/   # How it works page
│   │   │   │   ├── ai-assistant/   # AI chatbot
│   │   │   │   └── payment/       # Payment success and cancel
│   │   │   ├── (auth)/             # Login and registration
│   │   │   ├── (dashboard)/        # Role-based dashboard pages
│   │   │   │   ├── dashboard/      # Buyer dashboard
│   │   │   │   ├── operator/       # Operator dashboard
│   │   │   │   └── admin/          # Admin dashboard
│   │   │   ├── api/                # Next.js API routes
│   │   │   ├── layout.tsx          # Root layout
│   │   │   └── globals.css         # Global styles
│   │   ├── components/             # Reusable UI components
│   │   ├── hooks/                  # Custom React hooks
│   │   └── lib/                    # Utilities and configurations
│   ├── package.json
│   └── ...
│
├── server/                         # Express.js backend
│   ├── src/
│   │   ├── config/                 # Database, Stripe, Cloudinary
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
│   │   ├── app.js                  # Express application
│   │   └── server.js               # Server entry point
│   ├── package.json
│   └── ...
│
├── .gitignore
└── README.md
```

## 📄 Main Application Pages

### Public Pages
- `/` – Homepage
- `/batches` – Browse available harvest batches
- `/batches/[id]` – Batch details and pre-order
- `/about` – About KrishiHaat
- `/how-it-works` – Platform workflow
- `/ai-assistant` – AI Harvest Assistant
- `/login` – User login
- `/register` – User registration

### Buyer Dashboard
- `/dashboard` – Overview
- `/dashboard/orders` – My Orders
- `/dashboard/payments` – Payment History
- `/dashboard/profile` – Profile

### Operator Dashboard
- `/operator/dashboard` – Overview
- `/operator/dashboard/batches/new` – Add a Batch
- `/operator/dashboard/batches` – My Batches
- `/operator/dashboard/profile` – Profile

### Admin Dashboard
- `/admin/dashboard` – Overview
- `/admin/dashboard/crops` – Manage Crops
- `/admin/dashboard/users` – Manage Users
- `/admin/dashboard/batches` – All Batches
- `/admin/dashboard/transactions` – Transactions
- `/admin/dashboard/profile` – Profile

## ⚙️ Run Locally

### Prerequisites

- Node.js (20.9 or later recommended)
- npm
- MongoDB Atlas account or local MongoDB instance
- Stripe account (Test Mode)
- Google Gemini API key
- Cloudinary account

### 1. Clone the Repository

```bash
git clone https://github.com/badrulalambd/krishihaat.git

cd krishihaat
```

### 2. Set Up the Backend

```bash
cd server

npm install
```

Create a `.env` file inside the `server` folder and configure the required environment variables:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000

MONGODB_URI=your_mongodb_connection_string
MONGODB_DB=krishihaat

JWT_ISSUER=your_jwt_issuer
JWT_AUDIENCE=your_jwt_audience

GEMINI_API_KEY=your_gemini_api_key
GEMINI_API_MODEL=your_gemini_model

STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_CURRENCY=bdt
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

Start the backend:

```bash
npm run dev
```

The backend will run at:

`http://localhost:5000`

### 3. Set Up the Frontend

Open another terminal:

```bash
cd client

npm install
```

Create the frontend environment file (`.env.local`) and configure the required variables according to the authentication and API configuration in the project.

Make sure the Better Auth secret and database configuration are set correctly.

Start the frontend:

```bash
npm run dev
```

The frontend will run at:

`http://localhost:3000`

### 4. Test Stripe Webhooks Locally

For local payment testing, install the [Stripe CLI](https://docs.stripe.com/stripe-cli) and forward the required Checkout events to:

```text
http://localhost:5000/api/payments/webhook
```

Configure the webhook signing secret provided by Stripe CLI in `server/.env`.

## 👥 User Roles

| Role | Permissions |
|---|---|
| Buyer | Browse harvests, place pre-orders, make payments, and track orders |
| Operator | Manage harvest batches and fulfill customer orders |
| Admin | Manage crops, users, operators, batches, and transactions |

## 🔐 Security

- Role-based access control
- JWT-based API authentication
- Server-side request validation
- Protected dashboard routes
- Secure Stripe webhook verification
- Server-side payment and inventory validation
- Environment-based secret management

## 👨‍💻 Author

**Badrul Alam**

Full-Stack Web Developer | MERN Stack & Next.js

- GitHub: https://github.com/badrulalambd

---

⭐ If you find this project interesting, consider giving the repository a star!
