# MyPower

An online shop with an admin panel.

- `frontend/`: the website and admin panel (React, Vite)
- `backend/`: the API and database (Laravel 12, MySQL)

## Run it on your computer

You need PHP 8.2+, Composer, Node.js and MySQL.

```bash
# Backend: http://127.0.0.1:8010
cd backend
composer install
cp .env.example .env
php artisan key:generate
# In .env, set the DB_ values, FRONTEND_URL, ADMIN_EMAIL and ADMIN_PASSWORD. Then:
php artisan migrate --seed
composer start

# Frontend, in a second terminal
cd frontend
npm install
npm run dev
```

See [../frontend/README.md](../frontend/README.md) for more, including how to put it online.
