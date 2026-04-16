# Dubai Mall Middleware

This service wraps the public Dubai Mall store endpoint and returns smaller filtered JSON responses that are easier to consume from novomind API Call nodes.

## Source Endpoint

- `https://thedubaimall.com/en/data/get-all-stores`

## Local Run

```bash
npm install
npm start
```

Default local base URL:

- `http://localhost:3000`

## Endpoints

### Health

- `GET /health`

### Store search

- `GET /dubai-mall/stores/search?query=angelina`

### Store location

- `GET /dubai-mall/stores/location?query=angelina`

### Store category

- `GET /dubai-mall/stores/by-category?category=restaurant`

### Restaurant by cuisine

- `GET /dubai-mall/restaurants/by-cuisine?cuisine=french`

### Parking live

- `GET /dubai-mall/parking/live`

This currently returns `501 Not Implemented`.

## Suggested Production Base URL

Once deployed, replace the local base URL with your public host:

- `https://<your-host>`

Then your novomind API Call URLs become:

- `https://<your-host>/dubai-mall/stores/search?query={store_query}`
- `https://<your-host>/dubai-mall/stores/location?query={store_query}`
- `https://<your-host>/dubai-mall/stores/by-category?category={store_category}`
- `https://<your-host>/dubai-mall/restaurants/by-cuisine?cuisine={cuisine_query}`
