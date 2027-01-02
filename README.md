# 🎥 Streamly — A Full-Stack YouTube Clone (Learning Project)

**Streamly** is a video streaming platform inspired by YouTube, built as a full-stack learning project to explore cloud storage, user authentication, video uploads, and UI state management. It allows users to upload videos, stream content, like/comment, and subscribe to other users' channels.

> ⚠️ This project is created for **educational purposes only**, not intended for production use.

---

## ☁️ Deployment on AWS (DevOps)

The app is deployed to AWS **fully automated, with no manual console clicks**: infrastructure as code, immutable server images, and CI/CD pipelines.

| Tool | Role |
|---|---|
| **Terraform** | All AWS infrastructure: VPC, NAT, ALB, Auto Scaling group, CloudFront, S3, IAM, SSM. Remote S3 state with locking, reusable modules |
| **Packer + Ansible** | "Golden" Ubuntu 24.04 server images (AMIs) with the API baked in. Ansible roles: hardening, Node.js, the app, systemd service |
| **Jenkins** | 4 pipelines (infra, backend, frontend, release), configured 100% as code (JCasC + Job DSL), running in Docker |
| **AWS SSM Parameter Store** | Runtime config and encrypted secrets. Nothing secret in git, in Terraform state or in build logs |

```mermaid
flowchart LR
  user([Browser]) -->|HTTPS| cf[CloudFront]
  cf -->|"/* (static app)"| s3web[(S3 web bucket<br/>private, OAC)]
  cf -->|"/api/* (never cached)"| alb[ALB<br/>public subnets]
  alb --> asg[Auto Scaling group 2-4<br/>Ubuntu, private subnets]
  asg -->|"5432, TLS"| rds[(RDS PostgreSQL<br/>database subnets)]
  asg -->|VPC endpoint| s3media[(S3 media bucket)]
  user -. "pre-signed upload / stream" .-> s3media
```

- **Architecture and design decisions:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **How to deploy, operate and tear down:** [docs/RUNBOOK.md](docs/RUNBOOK.md)
- **Incidents: what broke, how it was debugged and fixed:** [docs/INCIDENTS.md](docs/INCIDENTS.md)

---

## 🛠 Tech Stack

### 🌐 Frontend (`/client`)
- **React.js** (with Vite)
- **Redux Toolkit** + **redux-persist** for state management
- **Styled Components** for scoped styling
- **React Router DOM** for navigation
- **MUI icons**
- **Axios** for HTTP requests (one shared client in `src/api.js`)

### 🔧 Backend (`/server`)
- **Node.js (22.18+) + Express.js** REST API
- **PostgreSQL + Prisma ORM** (schema, migrations applied at startup, foreign keys with cascading deletes)
- **node:test** end-to-end API tests against a real PostgreSQL (also run by the backend pipeline)
- **Amazon Cognito** sign-in (OAuth 2.0 authorization code + PKCE, handled by the server; ID tokens verified with **jose**)
- **Server-side sessions** in PostgreSQL behind an httpOnly, SameSite=Strict cookie (real logout: the session row is deleted)
- **AWS SDK v3** — pre-signed URLs for uploading to and streaming from S3
- **dotenv**, **cookie-parser**, **cors**

### ☁️ Cloud & Storage
- **AWS S3** — video & thumbnail files (uploaded straight from the browser with pre-signed URLs)
- **Amazon RDS for PostgreSQL** — profiles, sessions, videos, comments, likes, subscriptions
- **Amazon Cognito** — accounts: email + password (with email verification and password reset) or Google

---

## 🔐 Features

- ✅ Sign up / sign in with email + password or with Google, on Amazon Cognito's pages
- ✅ Upload & stream videos
- ✅ Like, dislike, comment, share and subscribe
- ✅ Feeds: random, trending, subscriptions, categories (by tag), search
- ✅ Library (your uploads) and watch history
- ✅ Light / dark mode
- ✅ Works on phones, tablets, laptops and big monitors: bottom tab bar + slide-in menu on phones, icon rail on tablets, full sidebar on desktop
- ✅ Sessions last 7 days; logging out ends them on the server immediately
- ✅ Monitored: JSON logs in CloudWatch, alarms + public uptime check emailing on failure, a dashboard, and a monthly cost alert

---

## 📁 Project Structure

```
root
├── client              # React frontend
│   └── src
│       ├── api.js      # shared axios client (calls /api, proxied to the server)
│       ├── components
│       ├── pages
│       └── redux
├── server              # Express backend
│   ├── .env
│   ├── auth            # Cognito: login redirect, code exchange, ID token check
│   ├── controllers
│   ├── db              # Prisma client, sessions, DB config/TLS, migrations runner
│   ├── middleware
│   ├── prisma          # schema.prisma + migrations
│   ├── routes
│   ├── test            # end-to-end API tests (with a fake Cognito)
│   └── utils           # S3 client, helpers
├── infra
│   ├── terraform       # bootstrap, ci (Jenkins IAM), modules/, envs/dev/{foundation,platform}
│   ├── packer          # golden AMI template
│   ├── ansible         # roles baked into the AMI
│   └── jenkins         # Jenkins controller + agent (Docker, JCasC)
├── jenkins             # the 4 Jenkinsfiles + their scripts
├── scripts             # one-off admin scripts (secrets into SSM, Google OAuth client)
├── docs                # architecture + runbook
└── README.md
```

The client needs no `.env`: it has no secrets.

#### `/server/.env`
```
DATABASE_URL=postgresql://streamly:streamly@localhost:5432/streamly
PORT=5001
AWS_ACCESS_KEY_ID=<your_aws_key>
AWS_SECRET_ACCESS_KEY=<your_aws_secret>
AWS_REGION=<your_s3_region>
S3_BUCKET_NAME=<your_bucket_name>
CLIENT_URL=http://localhost:5173
# Sign-in: the dev user pool also accepts http://localhost:5173 as a callback.
# Values are in SSM under /streamly/dev/app/COGNITO_* (created by the data stack).
COGNITO_DOMAIN=https://streamlyhub.auth.ap-south-1.amazoncognito.com
COGNITO_USER_POOL_ID=<user pool id>
COGNITO_CLIENT_ID=<app client id>
COGNITO_CLIENT_SECRET=<app client secret>
```

Your S3 bucket needs a CORS rule that allows `PUT` and `GET` from `http://localhost:5173`, so the browser can upload and play files.

---

## ▶️ Running it

Needs **Node.js 22.18+ or 24+** (the generated Prisma client is TypeScript, which these versions run directly) and Docker.

```
cd server
npm install        # also generates the Prisma client
npm run db:up      # local PostgreSQL 18 in Docker (docker-compose.dev.yml)
npm start          # applies migrations, then nodemon on port 5001
npm test           # end-to-end API tests (use a disposable database!)
```

Changing the data model: edit `server/prisma/schema.prisma`, then `npm run db:migrate -- --name what-changed`
and commit the new folder under `server/prisma/migrations/`.

```
cd client
npm install
npm run dev        # http://localhost:5173
```

The client calls `/api/...`; Vite proxies those requests to `http://localhost:5001` (see `client/vite.config.js`).

---

## 🧠 What I Learned
- Building a cloud-based media platform end-to-end
- Managing file uploads to AWS S3 with pre-signed URLs
- Implementing state management with Redux Toolkit
- Handling secure auth flows: OAuth 2.0 with PKCE against Amazon Cognito, server-side sessions
- Designing responsive, dynamic UIs using React and styled-components

## 📬 Contact
Feel free to reach out if you have any feedback or questions!
alok.kumar.chauhann@gmail.com
