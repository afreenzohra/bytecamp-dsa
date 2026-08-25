# Auth Testing Playbook — JavaDSA Lab

Full instructions cached from the integration_playbook_expert_v2 response.
When testing agent runs against auth-gated flows, follow these steps.

## Step 1: Create Test User & Session
```bash
mongosh --eval "
use('test_database');
var userId = 'test-user-' + Date.now();
var sessionToken = 'test_session_' + Date.now();
db.users.insertOne({
  user_id: userId,
  email: 'test.user.' + Date.now() + '@example.com',
  name: 'Test User',
  picture: 'https://via.placeholder.com/150',
  created_at: new Date()
});
db.user_sessions.insertOne({
  user_id: userId,
  session_token: sessionToken,
  expires_at: new Date(Date.now() + 7*24*60*60*1000),
  created_at: new Date()
});
print('Session token: ' + sessionToken);
print('User ID: ' + userId);
"
```

## Step 2: Test Backend API
Use the external REACT_APP_BACKEND_URL from /app/frontend/.env — NEVER localhost.

```bash
API=$(grep REACT_APP_BACKEND_URL /app/frontend/.env | cut -d '=' -f2)

# Auth check
curl -X GET "$API/api/auth/me" \
  -H "Authorization: Bearer $SESSION_TOKEN"

# Progress endpoints
curl -X GET "$API/api/progress" \
  -H "Authorization: Bearer $SESSION_TOKEN"

curl -X PATCH "$API/api/progress" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $SESSION_TOKEN" \
  -d '{"solved": ["array-max-min"]}'
```

## Step 3: Browser Testing
Set the cookie before navigating:
```python
await page.context.add_cookies([{
    "name": "session_token",
    "value": SESSION_TOKEN,
    "domain": "dsa-learn-java-1.internal.preview.emergentagent.com",
    "path": "/",
    "httpOnly": True,
    "secure": True,
    "sameSite": "None",
}])
await page.goto("https://dsa-learn-java-1.internal.preview.emergentagent.com/")
```

## Checklist
- User document has `user_id` field (custom UUID)
- Session `user_id` matches user's `user_id` exactly
- All queries use `{"_id": 0}` projection
- Backend queries use `user_id` (not `_id`)
- `/api/auth/me` returns user data (not 401)
- Header shows the user's picture/name after login
- Solved programs persist across incognito windows on the same account
