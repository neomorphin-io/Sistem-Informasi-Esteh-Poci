# ENTITY RELATIONSHIP DIAGRAM (ERD) — POCIPOS

Database menggunakan **PostgreSQL** yang dikelola dengan **Prisma ORM** (`backend/prisma/schema.prisma`).

```mermaid
erDiagram
    roles ||--o{ users : "memiliki"
    users ||--o{ transactions : "melayani (kasir)"
    users ||--o{ stock_movements : "mencatat"
    users ||--o{ purchases : "membuat / menerima"
    users ||--o{ activity_logs : "melakukan"

    categories ||--o{ products : "mengelompokkan"
    products ||--o{ product_variants : "memiliki varian"
    products ||--o{ product_recipes : "memiliki resep"
    product_variants ||--o{ product_recipes : "resep spesifik varian"
    ingredients ||--o{ product_recipes : "digunakan pada"

    customers ||--o{ transactions : "melakukan"
    transactions ||--|{ transaction_details : "memuat item"
    transactions ||--|{ transaction_payments : "pembayaran"
    payment_methods ||--o{ transaction_payments : "metode"
    products ||--o{ transaction_details : "direferensikan"
    product_variants ||--o{ transaction_details : "varian terjual"

    ingredients ||--o{ stock_movements : "riwayat stok"
    suppliers ||--o{ purchases : "memasok"
    purchases ||--|{ purchase_details : "memuat bahan"
    ingredients ||--o{ purchase_details : "dibeli dalam"

    roles {
        int id PK
        varchar name UK
        varchar display_name
    }
    users {
        int id PK
        int role_id FK
        varchar full_name
        varchar username UK
        varchar email UK
        varchar password_hash
        boolean is_active
        timestamp last_login_at
    }
    categories {
        int id PK
        varchar name UK
        boolean is_active
    }
    products {
        int id PK
        int category_id FK
        varchar sku UK
        varchar name
        text image_url
        decimal cost_price
        decimal selling_price
        boolean is_available
        boolean is_archived
    }
    product_variants {
        int id PK
        int product_id FK
        varchar name
        decimal price_adjustment
        decimal cost_adjustment
        decimal recipe_multiplier
    }
    ingredients {
        int id PK
        varchar code UK
        varchar name
        varchar unit
        decimal current_stock
        decimal minimum_stock
        decimal cost_per_unit
    }
    product_recipes {
        int id PK
        int product_id FK
        int variant_id FK
        int ingredient_id FK
        decimal quantity
    }
    transactions {
        int id PK
        varchar transaction_number UK
        int user_id FK
        int customer_id FK
        decimal subtotal
        decimal discount_amount
        decimal total_amount
        decimal total_cost
        varchar payment_method
        decimal amount_paid
        decimal change_amount
        varchar status
        text cancel_reason
    }
    transaction_details {
        int id PK
        int transaction_id FK
        int product_id FK
        int variant_id FK
        varchar product_name_snapshot
        decimal unit_cost_snapshot
        decimal unit_price_snapshot
        int quantity
        decimal subtotal
        jsonb recipe_snapshot
    }
    stock_movements {
        int id PK
        int ingredient_id FK
        int user_id FK
        varchar movement_type
        decimal quantity
        decimal stock_before
        decimal stock_after
        varchar reference_type
        varchar reference_id
    }
    suppliers {
        int id PK
        varchar code UK
        varchar name
        varchar phone
        text address
    }
    purchases {
        int id PK
        varchar purchase_number UK
        int supplier_id FK
        int user_id FK
        timestamp purchase_date
        decimal total_amount
        varchar status
        timestamp received_at
    }
    purchase_details {
        int id PK
        int purchase_id FK
        int ingredient_id FK
        decimal quantity
        decimal unit_price
        decimal subtotal
    }
    customers {
        int id PK
        varchar name
        varchar phone
        varchar email
    }
    business_settings {
        int id PK
        varchar business_name
        varchar outlet_name
        text receipt_header
        text receipt_footer
    }
```
