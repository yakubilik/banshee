# Requirements Document

## Introduction

The Haunted House is a demo target web application for Banshee, an in-browser monkey tester and shrinker. It is a polished Halloween shop page implemented in vanilla TypeScript with no frameworks or runtime dependencies, featuring a product catalog, shopping cart, coupon system, and four intentionally planted bugs for demonstration purposes.

## Glossary

- **Haunted_House**: The Halloween shop web application with product catalog and shopping cart functionality
- **Product_Catalog**: The collection of products available for purchase, each with id, name, price, stock, and emoji
- **Shopping_Cart**: The collection of selected products and quantities displayed in the bag panel
- **Coupon_System**: The discount mechanism supporting percentage, fixed amount, and shipping discounts
- **Renderer**: The component responsible for updating the DOM based on application state
- **State_Manager**: The component managing cart data, applied coupons, discounts, and messages
- **Event_Handler**: The component processing user interactions with product cards and cart controls
- **Vite_Build**: The build system configuration for multi-page application support

## Requirements

### Requirement 1: Multi-Page Application Structure

**User Story:** As a developer, I want to serve the Haunted House as a standalone page, so that I can demonstrate Banshee's capabilities on a clean target.

#### Acceptance Criteria

1. WHEN building the application, THE Vite_Build SHALL output haunted-house/index.html alongside the main index.html
2. THE Haunted_House SHALL be accessible at the /haunted-house/ path during development
3. THE Haunted_House SHALL have zero runtime dependencies beyond TypeScript and Vite

### Requirement 2: Product Catalog Display

**User Story:** As a shopper, I want to see available products in an attractive grid layout, so that I can browse and select items for purchase.

#### Acceptance Criteria

1. THE Product_Catalog SHALL display exactly six products with specified IDs, names, prices, stock, and emojis
2. THE Product_Catalog SHALL render in a 3-column grid with large emoji artwork tiles per product
3. THE Product_Catalog SHALL implement dark theme styling with specific colors, fonts, and spacing
4. THE Product_Catalog SHALL include subtle CSS-only animations and hover effects

### Requirement 3: Shopping Cart Functionality

**User Story:** As a shopper, I want to add, remove, and adjust quantities of products in my bag, so that I can review my selections before checkout.

#### Acceptance Criteria

1. WHEN a user clicks "Add" on a product card, THE Shopping_Cart SHALL increment the quantity of that product
2. WHEN a user clicks "Remove" on a cart line, THE Shopping_Cart SHALL remove that product entirely
3. WHEN a user changes a quantity input value, THE Shopping_Cart SHALL update the line quantity accordingly
4. THE Shopping_Cart SHALL start with exactly 1 Black Candle as an initial gift

### Requirement 4: Coupon Application

**User Story:** As a shopper, I want to apply discount coupons to my order, so that I can receive price reductions.

#### Acceptance Criteria

1. THE Coupon_System SHALL provide four selectable coupon options including "No coupon"
2. WHEN a user selects a coupon and clicks "Apply", THE Coupon_System SHALL compute and apply the discount
3. IF the BOO10 coupon is applied, THE Coupon_System SHALL reduce the subtotal by 10%
4. IF the TOMB20 coupon is applied, THE Coupon_System SHALL reduce the subtotal by €20
5. IF the FREESHIP coupon is applied, THE Coupon_System SHALL set shipping cost to €0

### Requirement 5: Order Processing

**User Story:** As a shopper, I want to checkout and see order confirmation, so that I can complete my purchase.

#### Acceptance Criteria

1. WHEN a user clicks "Checkout" with items in the cart, THE Haunted_House SHALL set orderPlaced to true
2. WHEN a user clicks "Checkout" with an empty cart, THE Haunted_House SHALL display "Your bag is empty."
3. THE Haunted_House SHALL display order totals including subtotal, discount, shipping, and final total
4. THE Haunted_House SHALL show negative totals in red when discounts exceed the subtotal

### Requirement 6: State Reset Functionality

**User Story:** As a developer, I want to reset the application to its initial state, so that I can restart demonstrations.

#### Acceptance Criteria

1. WHEN a user clicks "Reset", THE Haunted_House SHALL restore the initial cart with 1 Black Candle
2. WHEN a user clicks "Reset", THE Haunted_House SHALL clear any applied coupon
3. WHEN a user clicks "Reset", THE Haunted_House SHALL clear any discount and message

### Requirement 7: Deterministic Behavior Guarantee

**User Story:** As a developer, I want the application to be completely deterministic, so that Banshee can reliably reproduce bugs.

#### Acceptance Criteria

1. THE Haunted_House SHALL NOT use Math.random, Date, setTimeout, setInterval, or requestAnimationFrame
2. THE Haunted_House SHALL NOT make fetch requests or use localStorage
3. THE Haunted_House SHALL NOT submit forms or follow links except for specified ignore elements
4. ALL UI updates SHALL happen synchronously inside event handlers via a single render() function

### Requirement 8: Testing Interface

**User Story:** As a tester, I want to access application state programmatically, so that I can verify behavior.

#### Acceptance Criteria

1. THE Haunted_House SHALL expose a window.hauntedHouse object with cartTotal() method
2. THE Haunted_House SHALL expose a window.hauntedHouse object with getState() method
3. THE Haunted_House SHALL expose a window.hauntedHouse object with reset() method

### Requirement 9: Planted Bug Implementation

**User Story:** As a developer, I want intentional bugs for demonstration purposes, so that Banshee can detect and minimize them.

#### Acceptance Criteria

1. WHEN quantity input contains "-1", THEN the application SHALL trigger a TypeError when checking out
2. WHEN TOMB20 coupon reduces total below zero, THEN the application SHALL display negative totals
3. WHEN coupon is applied and line removed, THEN the application SHALL trigger a TypeError on quantity change
4. WHEN product quantity exceeds stock, THEN the application SHALL log a console.error message
5. THE planted bugs SHALL NOT be indicated by comments or identifiers in source code
