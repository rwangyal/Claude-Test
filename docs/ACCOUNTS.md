# Accounts and Roles

| Account | How it is created |
|---|---|
| Customer | Public sign-up: the `/register` page, or `POST /api/auth/register` |
| Driver, operations, admin | An existing admin calls `POST /api/auth/staff` |
| First admin | Promoted once in the database (below) |

Public sign-up always creates a customer with no company. Any `role` or
`company_id` in the request is ignored.

## Create the first admin

No API route can create an admin without an existing admin, so the first one
needs database access.

1. Register normally at `/register`.
2. Promote that account, using its email in lower case:

   ```bash
   docker exec -i wfs-shuttle-db psql -U wfs_user -d wfs_shuttle \
     -c "UPDATE users SET role = 'admin' WHERE email = 'you@example.com';"
   ```

   Without Docker, run the same `UPDATE` through `psql "$DATABASE_URL"`.
   It should report `UPDATE 1`.
3. Log out and log in again. The role is carried in the access token, so the
   old token still says `customer`.

## Create staff accounts

Log in as the admin and send the access token:

```bash
curl -X POST http://localhost:3000/api/auth/staff \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "driver@example.com",
    "password": "Initial@1234",
    "first_name": "Dana",
    "last_name": "Driver",
    "role": "driver"
  }'
```

`role` is required and must be `driver`, `operations` or `admin`. The response
holds the new user and no tokens; the staff member logs in with the password the
admin set. Callers who are not admins get `403`, and callers with no valid token
get `401`.

This creates the login only. A driver's license and TSA details live in the
`drivers` table, which has no API yet.

## Check accounts created before this rule

Earlier versions let public sign-up choose a role and company. Review existing
elevated or company-linked accounts:

```sql
SELECT email, role, company_id, created_at
FROM users
WHERE role <> 'customer' OR company_id IS NOT NULL
ORDER BY created_at;
```
