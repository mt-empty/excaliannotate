---
name: refactor
description: 'Surgical code refactoring to improve maintainability without changing behavior. Covers extracting functions, breaking down god structs/modules, improving type safety, eliminating code smells, and applying idiomatic Rust design patterns. Less drastic than repo-rebuilder; use for gradual improvements.'
license: MIT
---

# Refactor

## Overview

Improve code structure and readability without changing external behavior. Refactoring is gradual evolution, not revolution. Use this for improving existing Rust code, making it more idiomatic, and leaning into the compiler's guarantees.

## When to Use

Use this skill when:

- Code is hard to understand or maintain
- Functions, structs, or modules are too large
- Code smells (like excessive `unwrap()` or stringly-typed data) need addressing
- Adding features is difficult due to poor ownership or lifetime structures
- User asks "clean up this code", "refactor this", "improve this"

---

## Refactoring Principles

### The Golden Rules

1. **Behavior is preserved** - Refactoring doesn't change what the code does, only how.
2. **Small steps** - Make tiny changes, let `cargo check` and `cargo clippy` guide you.
3. **Version control is your friend** - Commit before and after each safe state.
4. **Tests are essential** - Without `cargo test` passing, you're not refactoring, you're editing.
5. **One thing at a time** - Don't mix refactoring with feature changes.

### When NOT to Refactor

```text
- Code that works and won't change again (if it ain't broke...)
- Critical production code without tests (add tests first)
- When you're under a tight deadline
- "Just because" - need a clear purpose
```

---

## Common Code Smells & Fixes

### 1. Long Function

```diff
# BAD: 200-line function that does everything
- async fn process_order(order_id: Uuid) -> Result<Receipt, Error> {
-     // 50 lines: fetch order from DB
-     // 30 lines: validate order
-     // 40 lines: calculate pricing
-     // 30 lines: update inventory
-     // 20 lines: create shipment
-     // 30 lines: send notifications
- }

# GOOD: Broken into focused functions
+ async fn process_order(order_id: Uuid) -> Result<Receipt, Error> {
+     let order = fetch_order(order_id).await?;
+     validate_order(&order)?;
+     let pricing = calculate_pricing(&order);
+     update_inventory(&order).await?;
+     let shipment = create_shipment(&order).await?;
+     send_notifications(&order, &pricing, &shipment).await?;
+     
+     Ok(Receipt { order, pricing, shipment })
+ }
```

### 2. Duplicated Code

```diff
# BAD: Same logic in multiple places
- fn calculate_user_discount(user: &User) -> f64 {
-     match user.membership.as_str() {
-         "gold" => user.total * 0.2,
-         "silver" => user.total * 0.1,
-         _ => 0.0,
-     }
- }
-
- fn calculate_order_discount(order: &Order) -> f64 {
-     match order.user.membership.as_str() {
-         "gold" => order.total * 0.2,
-         "silver" => order.total * 0.1,
-         _ => 0.0,
-     }
- }

# GOOD: Extract common logic
+ fn get_membership_discount_rate(membership: &Membership) -> f64 {
+     match membership {
+         Membership::Gold => 0.2,
+         Membership::Silver => 0.1,
+         Membership::Bronze => 0.0,
+     }
+ }
+
+ fn calculate_user_discount(user: &User) -> f64 {
+     user.total * get_membership_discount_rate(&user.membership)
+ }
+
+ fn calculate_order_discount(order: &Order) -> f64 {
+     order.total * get_membership_discount_rate(&order.user.membership)
+ }
```

### 3. God Struct / Large Module

```diff
# BAD: God struct that knows too much
- struct AppManager { db: DbPool, mailer: Mailer, payment: StripeClient }
- impl AppManager {
-     async fn create_user(&self) { /* ... */ }
-     async fn update_user(&self) { /* ... */ }
-     async fn send_email(&self) { /* ... */ }
-     async fn generate_report(&self) { /* ... */ }
-     async fn process_payment(&self) { /* ... */ }
-     // 50 more methods...
- }

# GOOD: Single responsibility per domain
+ struct UserService { db: DbPool }
+ impl UserService {
+     async fn create(&self, data: CreateUser) { /* ... */ }
+ }
+
+ struct EmailService { mailer: Mailer }
+ impl EmailService {
+     async fn send(&self, to: &Email, subject: &str) { /* ... */ }
+ }
+
+ struct PaymentService { client: StripeClient }
+ impl PaymentService {
+     async fn process(&self, amount: Money) { /* ... */ }
+ }
```

### 4. Long Parameter List

```diff
# BAD: Too many parameters
- fn create_user(email: String, pass: String, name: String, age: Option<u8>, city: Option<String>) {
-     /* ... */
- }

# GOOD: Group related parameters into a Struct
+ struct CreateUserCmd {
+     pub email: String,
+     pub password: SecretString,
+     pub name: String,
+     pub age: Option<u8>,
+     pub address: Option<Address>,
+ }
+
+ fn create_user(cmd: CreateUserCmd) {
+     /* ... */
+ }

# EVEN BETTER: Use the Builder pattern
+ let cmd = CreateUserCmd::builder()
+     .email("test@example.com")
+     .password("secure123")
+     .name("Test User")
+     .build()?;
```

### 5. Feature Envy

```diff
# BAD: Method that uses another struct's data more than its own
- impl Order {
-     fn calculate_discount(&self, user: &User) -> f64 {
-         if user.membership_level == Membership::Gold {
+             return self.total * 0.2;
+         }
+         if user.account_age_days > 365 {
+             return self.total * 0.1;
+         }
+         0.0
+     }
+ }

# GOOD: Move logic to the struct that owns the data
+ impl User {
+     fn get_discount_rate(&self) -> f64 {
+         if self.membership_level == Membership::Gold { return 0.2; }
+         if self.account_age_days > 365 { return 0.1; }
+         0.0
+     }
+ }
+
+ impl Order {
+     fn calculate_discount(&self, user: &User) -> f64 {
+         self.total * user.get_discount_rate()
+     }
+ }
```

### 6. Primitive Obsession (Stringly Typed Code)

```diff
# BAD: Using raw primitives for domain concepts
- fn send_email(to: &str, subject: &str, body: &str) { /* ... */ }
- send_email("user@example", "Hello", "...");

# GOOD: Use the Newtype pattern
+ #[derive(Debug, Clone, PartialEq, Eq)]
+ struct Email(String);
+
+ impl TryFrom<String> for Email {
+     type Error = EmailError;
+     fn try_from(value: String) -> Result<Self, Self::Error> {
+         if !value.contains('@') {
+             return Err(EmailError::InvalidFormat);
+         }
+         Ok(Self(value))
+     }
+ }
+
+ fn send_email(to: &Email, subject: &str, body: &str) { /* ... */ }
+
+ // Usage
+ let email = Email::try_from("user@example.com".to_string())?;
+ send_email(&email, "Hello", "...");
```

### 7. Magic Numbers/Strings

```diff
# BAD: Unexplained values
- if user.status == 2 { /* ... */ }
- let discount = total * 0.15;
- tokio::time::sleep(Duration::from_millis(86400000)).await;

# GOOD: Enums and Named Constants
+ #[derive(PartialEq)]
+ enum UserStatus {
+     Active,
+     Inactive,
+     Suspended,
+ }
+
+ const PREMIUM_DISCOUNT_RATE: f64 = 0.15;
+ const ONE_DAY: Duration = Duration::from_secs(24 * 60 * 60);
+
+ if user.status == UserStatus::Inactive { /* ... */ }
+ let discount = total * PREMIUM_DISCOUNT_RATE;
+ tokio::time::sleep(ONE_DAY).await;
```

### 8. Nested Conditionals (Arrow Code)

```diff
# BAD: Deeply nested pattern matching
- fn process(order: Option<Order>) -> Result<(), Error> {
-     if let Some(o) = order {
-         if let Some(u) = o.user {
-             if u.is_active {
-                 if o.total > 0.0 {
-                     return process_order(o);
+                 } else {
+                     return Err(Error::InvalidTotal);
+                 }
+             } else {
+                 return Err(Error::UserInactive);
+             }
+         } else {
+             return Err(Error::NoUser);
+         }
+     } else {
+         return Err(Error::NoOrder);
+     }
+ }

# GOOD: Guard clauses and the `?` operator
+ fn process(order: Option<Order>) -> Result<(), Error> {
+     let o = order.ok_or(Error::NoOrder)?;
+     let u = o.user.as_ref().ok_or(Error::NoUser)?;
+     
+     if !u.is_active {
+         return Err(Error::UserInactive);
+     }
+     if o.total <= 0.0 {
+         return Err(Error::InvalidTotal);
+     }
+     
+     process_order(o)
+ }
```

### 9. Dead Code

```diff
# BAD: Unused code lingers or is commented out
- fn old_implementation() { /* ... */ }
- const DEPRECATED_VALUE: i32 = 5;
- use crate::unused_module::Thing;
- // Commented out code
- // fn old_code() { /* ... */ }

# GOOD: Remove it or use #[allow(dead_code)] explicitly if WIP
+ // Delete unused functions, imports, and commented code.
+ // If you need it again, git history has it.
```

### 10. Inappropriate Intimacy

```diff
# BAD: One struct reaches deep into another's fields
- impl OrderProcessor {
-     fn process(&self, order: &mut Order) {
-         let street = &order.user.profile.address.street; // Too intimate
-         order.repository.connection.execute(...); // Breaking encapsulation
+     }
+ }

# GOOD: Ask, don't tell
+ impl OrderProcessor {
+     fn process(&self, order: &mut Order) {
+         let address = order.shipping_address(); // Order knows how to get it
+         order.save(); // Order knows how to save itself
+     }
+ }
```

---

## Extract Method Refactoring

### Before and After

```diff
# Before: One long formatting function
- fn print_report(users: &[User]) {
-     println!("USER REPORT");
-     println!("============");
-     println!();
-     println!("Total users: {}", users.length);
-     println!();
-     println!("ACTIVE USERS");
-     println!("------------");
-     let active: Vec<_> = users.iter().filter(|u| u.is_active).collect();
-     for u in &active {
-         println!("- {} ({})", u.name, u.email);
-     }
-     println!("\nActive: {}\n", active.len());
-     
-     println!("INACTIVE USERS");
-     println!("--------------");
-     let inactive: Vec<_> = users.iter().filter(|u| !u.is_active).collect();
-     for u in &inactive {
-         println!("- {} ({})", u.name, u.email);
-     }
-     println!("\nInactive: {}\n", inactive.len());
- }

# After: Extracted into private helpers
+ fn print_report(users: &[User]) {
+     print_header("USER REPORT");
+     println!("Total users: {}\n", users.len());
+     
+     let (active, inactive): (Vec<_>, Vec<_>) = users.iter().partition(|u| u.is_active);
+     
+     print_user_section("ACTIVE USERS", &active);
+     print_user_section("INACTIVE USERS", &inactive);
+ }
+
+ fn print_header(title: &str) {
+     println!("{title}");
+     println!("{}", "=".repeat(title.len()));
+     println!();
+ }
+
+ fn print_user_section(title: &str, users: &[&User]) {
+     println!("{title}");
+     println!("{}", "-".repeat(title.len()));
+     for u in users {
+         println!("- {} ({})", u.name, u.email);
+     }
+     println!("\n{}: {}\n", title.split_whitespace().next().unwrap(), users.len());
+ }
```

---

## Design Patterns for Refactoring

### Strategy Pattern (Using Traits)

```diff
# Before: Hardcoded logic blocks
- fn calculate_shipping(order: &Order, method: &str) -> f64 {
-     match method {
-         "standard" => if order.total > 50.0 { 0.0 } else { 5.99 },
-         "express" => if order.total > 100.0 { 9.99 } else { 14.99 },
+         "overnight" => 29.99,
+         _ => panic!("Unknown method"),
+     }
+ }

# After: Trait-based Strategy pattern
+ trait ShippingStrategy {
+     fn calculate(&self, order: &Order) -> f64;
+ }
+
+ struct StandardShipping;
+ impl ShippingStrategy for StandardShipping {
+     fn calculate(&self, order: &Order) -> f64 {
+         if order.total > 50.0 { 0.0 } else { 5.99 }
+     }
+ }
+
+ struct ExpressShipping;
+ impl ShippingStrategy for ExpressShipping {
+     fn calculate(&self, order: &Order) -> f64 {
+         if order.total > 100.0 { 9.99 } else { 14.99 }
+     }
+ }
+
+ // Use generics for static dispatch, or Box<dyn ShippingStrategy> for dynamic
+ fn calculate_shipping<S: ShippingStrategy>(order: &Order, strategy: &S) -> f64 {
+     strategy.calculate(order)
+ }
```

### Typestate Pattern (State Machine via Types)

```diff
# Before: Runtime state checks
- struct BlogPost {
-     content: String,
-     is_published: bool,
- }
- impl BlogPost {
-     fn request_review(&mut self) -> Result<(), Error> {
-         if self.is_published { return Err(Error::AlreadyPublished); }
-         // ...
-         Ok(())
-     }
- }

# After: Compile-time state validation (Typestate)
+ struct DraftPost(String);
+ struct PendingReviewPost(String);
+ struct PublishedPost(String);
+
+ impl DraftPost {
+     fn request_review(self) -> PendingReviewPost {
+         PendingReviewPost(self.0)
+     }
+ }
+
+ impl PendingReviewPost {
+     fn approve(self) -> PublishedPost {
+         PublishedPost(self.0)
+     }
+ }
+ // Impossible to call `request_review` on a PublishedPost. The compiler forbids it.
```

---

## Refactoring Steps

### Safe Refactoring Process

```text
1. PREPARE
   - Run `cargo test` to ensure green state
   - Ensure `cargo clippy` has no pre-existing warnings
   - Create feature branch

2. IDENTIFY
   - Find the code smell to address
   - Understand the current borrow/ownership structure
   - Plan the refactoring

3. REFACTOR (small steps)
   - Make one small change
   - Run `cargo check`
   - Run `cargo test`
   - Commit if tests pass
   - Repeat

4. VERIFY
   - All tests pass
   - Manual testing if needed
   - No performance regression

5. CLEAN UP
   - Run `cargo fmt`
   - Run `cargo clippy`
   - Final commit
```

---

## Refactoring Checklist

### Code Quality

- [ ] Functions are small (< 50 lines)
- [ ] Functions do one thing
- [ ] No duplicated code
- [ ] No excessive or unjustified `unwrap()` / `expect()` calls
- [ ] No magic numbers/strings
- [ ] Clippy passes cleanly (`cargo clippy -- -D warnings`)

### Structure

- [ ] Clear module boundaries (`mod.rs` or directory structure)
- [ ] Encapsulation is respected (fields are private unless explicitly `pub`)
- [ ] Traits are used appropriately for shared behavior
- [ ] Lifetimes are clear and minimal (avoiding `'a` soup where possible)

### Type Safety

- [ ] "Stringly typed" data moved to enums or newtypes
- [ ] Typestate pattern used for state machines where applicable
- [ ] Custom `Error` types implemented (e.g., via `thiserror` or manual `std::error::Error`)
- [ ] Appropriate use of `Option<T>` and `Result<T, E>`

### Testing

- [ ] Refactored code maintains test coverage
- [ ] Tests cover edge cases
- [ ] `cargo test` passes completely

---

## Common Refactoring Operations

| Operation                                     | Rust Equivalent / Description                   |
| --------------------------------------------- | ----------------------------------------------- |
| Extract Method                                | Extract into a private helper `fn`              |
| Extract Struct                                | Move related fields into a sub-struct           |
| Extract Trait                                 | Define a `trait` from shared implementation     |
| Inline Method                                 | Move `fn` body back to caller                   |
| Rename Method/Variable                        | Improve clarity (using `snake_case`)            |
| Introduce Parameter Object                    | Group related parameters into a `struct`        |
| Replace Conditional with Polymorphism         | Use `trait` implementations or `enum` dispatch  |
| Replace Magic Number with Constant            | `const` or `static` declarations                |
| Replace Nested Conditional with Guard Clauses | Use early returns or the `?` operator           |
| Replace Primitives with Types                 | Apply the Newtype pattern (e.g., `Id(Uuid)`)    |
| Replace Runtime Checks with Typestate         | Encode state transitions into the type system   |
| Replace Inheritance with Delegation           | Use Composition (structs containing structs)    |
