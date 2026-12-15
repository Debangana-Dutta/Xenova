# 🌿 Xenova
### Student Finance & Productivity Management Platform

<p align="center">
  A unified space to manage student finances, organise academic goals, build productive habits, and track personal growth.
</p>

<p align="center">
  <a href="https://xenova-app.vercel.app/">Live Application</a> •
  <a href="https://github.com/Debangana-Dutta/Xenova">GitHub Repository</a>
</p>

---

## 📌 Overview

**Xenova** is a full-stack student finance and productivity management platform built using the MERN stack.

Students often use multiple applications to manage their expenses, academic schedules, study sessions, extracurricular activities, and personal goals. Xenova brings these essential activities together in one integrated platform.

It combines financial tracking, academic planning, productivity analytics, focus sessions, and interactive growth environments to encourage consistent and organised student life.

The platform is designed around a clean, student-friendly interface that makes everyday planning and progress tracking more intuitive.

## ✨ Features

### 💰 1. Finance Management
- Set and manage monthly budgets.
- Record income and expenses.
- Categorise financial transactions.
- Edit and delete transactions.
- Monitor spending and remaining budget.
- View financial summaries and category-wise expense breakdowns.
- Track budget utilisation through visual indicators.

### 📚 2. Academic Planning
- Create and manage academic subjects.
- Set subject-wise target study hours.
- Organise topics and monitor their completion status.
- Maintain an academic study schedule.
- Track planned study blocks through the calendar.

### ⏱️ 3. Focus Timer
- Customisable focus, short-break, and long-break durations.
- Start, pause, resume, and reset focus sessions.
- Associate study sessions with subjects.
- Track completed focus sessions.
- Select different study environments.
- Record study activity for productivity tracking.

### 📊 4. Productivity Analytics
- Monitor daily and overall productivity.
- View study activity through a GitHub-style contribution heatmap.
- Track study streaks.
- Review focus-session history.
- Analyse productivity trends and study consistency.

### 🏆 5. Activities & Achievements
- Record extracurricular and co-curricular activities.
- Maintain activity descriptions and relevant details.
- Upload supporting certificates and documents.
- Update and manage existing activity records.
- Keep achievements organised in one place.

### 🌱 6. Interactive Growth Worlds
- Explore interactive study-growth environments.
- Choose and personalise study companions.
- Track progress through character and world interactions.
- Explore Bloom Garden and Mountain Journey experiences.
- Connect consistent study activity with a visual sense of progress.

### 👤 7. Authentication & Profile Management
- User registration and login.
- Secure session management.
- Protected application routes.
- Profile and account information management.
- Monthly budget preference management.
- Password change and logout functionality.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js 18, React Router |
| Styling | Tailwind CSS, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens (JWT), HTTP-only cookies |
| Password Security | bcryptjs |
| API Communication | Axios |
| Data Visualisation | Recharts |
| Icons | Lucide React |
| File Uploads | Multer |
| Development Tools | Nodemon, Concurrently |
| Deployment | Vercel, Render, MongoDB Atlas |

---

## 🏗️ System Architecture

Xenova follows a client-server architecture.

```text
                 STUDENT
                    |
                    v
           React Frontend
          (React.js / Axios)
                    |
                    v
             REST API Layer
                (Express)
                    |
          +---------+---------+
          |         |         |
          v         v         v
       Auth API  Finance API  Productivity API
          |         |         |
          +---------+---------+
                    |
                    v
               Mongoose
                    |
                    v
                MongoDB
```

### Application Flow

1. The student accesses the React frontend.
2. Authentication establishes a secure user session.
3. The frontend communicates with the backend through REST API requests.
4. Express processes requests through routes, middleware, and controllers.
5. Mongoose handles database operations.
6. MongoDB stores user-specific information.
7. The backend returns the required data to the frontend.
8. React updates the interface with the latest information.

---

## 📂 Project Structure

```text
Xenova/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/
│   │   ├── services/
│   │   └── utils/
│   ├── package.json
│   └── tailwind.config.js
│
├── server/
│   ├── config/
│   │   └── db.js
│   │
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── uploads/
│   ├── server.js
│   └── .env
│
├── package.json
├── package-lock.json
└── README.md
```

### Directory Responsibilities

| Directory | Purpose |
|---|---|
| `client/src/components` | Reusable UI components |
| `client/src/pages` | Application pages and screens |
| `client/src/context` | Shared application state |
| `client/src/services` | API communication |
| `client/src/utils` | Shared utilities and constants |
| `server/config` | Database configuration |
| `server/controllers` | Application business logic |
| `server/middleware` | Authentication and error handling |
| `server/models` | MongoDB data models |
| `server/routes` | REST API endpoint definitions |
| `server/uploads` | Uploaded certificate files |

---

## 🚀 Getting Started

Follow these instructions to run Xenova locally.

### 1. Prerequisites

Install the following:

- [Node.js](https://nodejs.org/) (v18 or later)
- npm (included with Node.js)
- [MongoDB Atlas](https://www.mongodb.com/atlas) or a local MongoDB installation
- Git

### 2. Clone the Repository

```bash
git clone https://github.com/Debangana-Dutta/Xenova.git

cd Xenova
```

### 3. Install Dependencies

Install the backend dependencies:

```bash
npm install
```

Install the frontend dependencies:

```bash
cd client
npm install
cd ..
```

Alternatively, use the root installation script:

```bash
npm run install-all
```

### 4. Configure Environment Variables

Create a `.env` file inside the `server` directory.

```text
server/.env
```

Add the following configuration:

```env
PORT=5001

MONGO_URI=your_mongodb_connection_string

JWT_SECRET=your_secure_random_secret

CLIENT_URL=http://localhost:3000

NODE_ENV=development
```

**Environment Variable Description**

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used for JWT signing and verification |
| `CLIENT_URL` | Frontend origin allowed by CORS |
| `NODE_ENV` | Application environment |

**MongoDB Atlas Setup**

1. Create a MongoDB Atlas account.
2. Create a cluster.
3. Create a database user.
4. Configure the network access allowlist.
5. Copy your MongoDB connection string.
6. Replace the placeholder in `MONGO_URI`.
7. Save your `.env` file.

Example connection string:

```text
mongodb+srv://username:password@cluster.mongodb.net/xenova
```

Replace the placeholders with your actual database credentials.

**Important:** Never commit your `.env` file, database credentials, or JWT secret to GitHub.

### 5. Run the Application

**Option A: Start Both Servers Together**

From the project root:

```bash
npm run dev
```

**Option B: Start Backend and Frontend Separately**

Terminal 1 – Backend:

```bash
npm run server
```

Terminal 2 – Frontend:

```bash
cd client
npm start
```

### 6. Access the Application

| Service | Local URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend | http://localhost:5001 |
| API Health Check | http://localhost:5001/api/health |

Register a new account to start using Xenova.

---

## 🔌 API Overview

The backend exposes RESTful API endpoints organised into three main modules.

### Authentication – `/api/auth`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/register` | Register a new user |
| POST | `/login` | Authenticate a user |
| GET | `/me` | Retrieve current user details |
| PUT | `/me` | Update profile information |
| PUT | `/me/password` | Change account password |
| POST | `/logout` | End the authenticated session |

### Finance – `/api/finance`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/summary` | Retrieve financial summary |
| GET | `/transactions` | Retrieve transactions |
| POST | `/transactions` | Create a transaction |
| PUT | `/transactions/:id` | Update a transaction |
| DELETE | `/transactions/:id` | Delete a transaction |

### Productivity – `/api/productivity`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/subjects` | Retrieve subjects |
| POST | `/subjects` | Create a subject |
| PUT | `/subjects/:id` | Update a subject |
| DELETE | `/subjects/:id` | Delete a subject |
| GET | `/blocks` | Retrieve study blocks |
| POST | `/blocks` | Create a study block |
| PUT | `/blocks/:id` | Update a study block |
| DELETE | `/blocks/:id` | Delete a study block |
| GET | `/preferences` | Retrieve preferences |
| PUT | `/preferences` | Update preferences |
| GET | `/growth` | Retrieve growth information |
| PUT | `/growth` | Update selected character |
| POST | `/growth/discover` | Record a growth discovery |
| POST | `/timer` | Record timer events |
| GET | `/heatmap` | Retrieve productivity heatmap data |
| GET | `/summary` | Retrieve productivity summary |
| GET | `/focus-sessions` | Retrieve focus sessions |
| POST | `/focus-sessions` | Create a focus session |
| GET | `/activities` | Retrieve activities |
| POST | `/activities` | Create an activity |
| PUT | `/activities/:id` | Update an activity |
| DELETE | `/activities/:id` | Delete an activity |

All Finance and Productivity routes require authentication.

---

## 🔐 Security

Xenova implements several security mechanisms:

- JWT-based user authentication.
- HTTP-only authentication cookies.
- Password hashing using bcryptjs.
- Protected backend routes.
- User-specific data access.
- CORS configuration with credential support.
- File-type validation for certificate uploads.
- File-size restrictions for uploaded documents.
- Centralised error-handling middleware.

### Certificate Uploads

The application supports certificate and document uploads through Multer.

Supported formats:

- PDF
- PNG
- JPG / JPEG
- WEBP

Maximum file size: **5 MB**.

Uploaded files are stored in the backend's `server/uploads/` directory.

For production deployment, persistent storage should be configured if uploaded files need to survive server restarts or instance replacement.

---

## ☁️ Deployment

Xenova uses the following deployment architecture:

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |

### Frontend Deployment

The React application can be deployed through Vercel by connecting the GitHub repository and configuring the frontend build settings.

### Backend Deployment

The Express backend can be deployed through Render using the root project configuration.

Configure the required environment variables in the deployment dashboard.

### Database Deployment

MongoDB Atlas provides the hosted database connection used by the backend.

Ensure that network access and database credentials are correctly configured.

---

## 🎯 Project Objectives

Xenova aims to:

1. Bring student finance and productivity management into one platform.
2. Encourage consistent academic planning and study habits.
3. Provide meaningful insights into financial and productivity patterns.
4. Make extracurricular achievement tracking easier.
5. Encourage motivation through interactive growth experiences.
6. Provide a structured and accessible digital environment for student life.

---

## 🔮 Future Scope

Potential areas for further development include:

- More advanced productivity reports.
- Additional academic planning insights.
- Expanded growth environments and interactions.
- Improved financial analytics.
- Additional personalisation options.

---

## 👩‍💻 Author

**Debangana Dutta**

B.Tech (Honours) – Computer Science and Engineering

XIM University, Bhubaneswar

- GitHub: [Debangana-Dutta](https://github.com/Debangana-Dutta)
- LinkedIn: [Debangana Dutta](https://www.linkedin.com/in/debangana-dutta/)

---

## 📄 License

No license has currently been specified for this repository. All rights are reserved by the copyright holder unless a license is added.

---

<p align="center">
  <strong>🌿 Xenova – Your Goals. Your Growth. Your Journey.</strong>
  <br/>
  Built to make student life more organised, productive, and financially aware.
</p>
