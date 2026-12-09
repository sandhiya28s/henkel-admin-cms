
import type { Field, Module } from "./types";

// Shared configuration
const STATUS: Field = {
  name: "status",
  label: "Status",
  type: "select",
  options: ["Active", "Inactive"],
};

const C = "countries.countryName";

const SIZES = [
  "50ml",
  "100ml",
  "200ml",
  "250ml",
  "360ml",
  "500ml",
  "750ml",
  "1L",
  "3L",
  "10tabs",
];

const MSL_ROWS: [string, string][] = [
  ["msl", "MSL"],
  ["xl", "XL"],
  ["large", "Large"],
  ["medium", "Medium"],
  ["small", "Small"],
  ["xsmall", "XSmall"],
  ["pharmaLarge", "Pharma Large"],
  ["pharmaMedium", "Pharma Medium"],
  ["pharmaSmall", "Pharma Small"],
];

const R = ["edit", "delete"] as const;
const RV = ["view", "edit", "delete"] as const;

const col = (key: string, label: string, type?: any, get?: any) => ({
  key,
  label,
  type,
  get,
});

// Shared module builder
const m = (
  x: Omit<Module, "actions"> & { actions?: Module["actions"] }
): Module => ({
  actions: [...R],
  ...x,
  fields:
    x.noStatus || x.fields.some((f) => f.name === "status")
      ? x.fields
      : [...x.fields, STATUS],
});

// All CMS modules
export const modules: Module[] = [
  // 1. DATA SETUP
  m({
    key: "data-setup",
    path: "lov",
    title: "Data Setup",
    group: "master",
    columns: [
      col("type", "Type"),
      col("name", "Name"),
      col("status", "Status", "status"),
    ],
    fields: [
      {
        name: "type",
        label: "Type",
        type: "select",
        options: ["product status", "configuration"],
        required: true,
      },
      { name: "name", label: "Name", required: true },
      { name: "description", label: "Description", required: true },
    ],
  }),

  // 2. COUNTRIES
  m({
    key: "countries",
    path: "country",
    title: "Country",
    group: "master",
    columns: [
      col("countryCode", "Country Code"),
      col("countryName", "Country Name"),
      col("manufCountry", "Manf Country", "bool"),
      col("userCountry", "User Country", "bool"),
      col("status", "Status", "status"),
    ],
    fields: [
      { name: "countryCode", label: "Country Code", required: true },
      { name: "countryName", label: "Country Name", required: true },
      {
        name: "manufCountry",
        label: "Manf. Country",
        type: "checkbox",
      },
      {
        name: "userCountry",
        label: "User Country",
        type: "checkbox",
      },
    ],
  }),

  // 3. PORTFOLIOS
  m({
    key: "portfolios",
    path: "portfolio",
    title: "Portfolio",
    group: "master",
    columns: [
      col("portfolioName", "Portfolio Name"),
      col("icon1", "Icon 1", "image"),
      col("icon2", "Icon 2", "image"),
      col("status", "Status", "status"),
    ],
    fields: [
      {
        name: "portfolioName",
        label: "Portfolio Name",
        required: true,
      },
      {
        name: "icon1",
        label: "Portfolio Icon 1",
        type: "file",
        required: true,
      },
      {
        name: "icon2",
        label: "Portfolio Icon 2",
        type: "file",
      },
    ],
  }),

  // 4. BRANDS
  m({
    key: "brands",
    path: "brand",
    title: "Brand",
    group: "master",
    columns: [
      col("brandName", "Brand Name"),
      col("logo", "Logo", "image"),
      col("bgH", "Background (Horizontal)", "image"),
      col("bgV", "Background (Vertical)", "image"),
      col("colorCode", "Color Code", "color"),
      col("status", "Status", "status"),
    ],
    fields: [
      { name: "brandName", label: "Brand Name", required: true },
      { name: "logo", label: "Logo", type: "file" },
      {
        name: "bgH",
        label: "Background (Horizontal)",
        type: "file",
        required: true,
      },
      {
        name: "bgV",
        label: "Background (Vertical)",
        type: "file",
        required: true,
      },
      {
        name: "colorCode",
        label: "Color Code",
        type: "color",
        required: true,
      },
    ],
  }),

  // 5. CATEGORIES
  m({
    key: "categories",
    path: "category",
    title: "Category",
    group: "master",
    columns: [
      col("categoryName", "Category Name"),
      col("status", "Status", "status"),
    ],
    fields: [
      {
        name: "categoryName",
        label: "Category Name",
        required: true,
      },
    ],
  }),

  // 6. SUB CATEGORIES
  m({
    key: "subcategories",
    path: "sub-category",
    title: "Sub Category",
    group: "master",
    columns: [
      col("category", "Category"),
      col("subCategoryName", "Sub-Category Name"),
      col("status", "Status", "status"),
      col("sequenceNo", "Sequence No"),
    ],
    fields: [
      {
        name: "category",
        label: "Category",
        type: "select",
        from: "categories.categoryName",
        required: true,
      },
      {
        name: "subCategoryName",
        label: "Sub Category Name",
        required: true,
      },
      {
        name: "sequenceNo",
        label: "Sequence No",
        type: "number",
        required: true,
      },
      {
        name: "isMsl",
        label: "Is sub category belongs to MSL?",
        type: "radio",
        options: ["Yes", "No"],
        required: true,
      },
    ],
  }),

  // 7. USERS
  m({
    key: "users",
    path: "user",
    title: "User",
    group: "components",
    actions: [...RV],

    derive: (r) => ({
      ...r,
      fullName: `${r.firstName || ""} ${r.lastName || ""}`.trim(),
    }),

    columns: [
      col("userCode", "User Code"),
      col("fullName", "User Name"),
      col("email", "Email"),
      col("country", "Country"),
      col("profilePicture", "Profile", "image"),
      col("status", "Status", "status"),
    ],

    fields: [
      { name: "userCode", label: "User Code", required: true },
      { name: "firstName", label: "First Name", required: true },
      { name: "lastName", label: "Last Name", required: true },
      {
        name: "email",
        label: "E-mail",
        type: "email",
        required: true,
      },
      { name: "contactNumber", label: "Contact Number" },
      { name: "address1", label: "Address 1" },
      { name: "address2", label: "Address 2" },
      { name: "city", label: "City" },
      { name: "state", label: "State" },
      {
        name: "country",
        label: "Country of Origin",
        type: "select",
        from: C,
        required: true,
      },
      { name: "zipCode", label: "Zip Code" },
      {
        name: "profilePicture",
        label: "Profile Picture",
        type: "file",
      },
      {
        name: "role",
        label: "Role",
        type: "select",
        options: ["Admin Head", "Admin", "User"],
        required: true,
      },
    ],
  }),

  // 8. BRAND & CATEGORY
  m({
    key: "brand-category",
    path: "brand-category",
    title: "Brand & Category",
    group: "components",

    derive: (r) => ({
      ...r,
      label: `${r.category || ""} - ${r.brand || ""}`.trim(),
    }),

    columns: [
      col("brand", "Brand"),
      col("category", "Category"),
      col("brandKv", "Brand KV", "image"),
      col("portfolioImage", "Portfolio Image", "image"),
      col("feature", "Feature", "image"),
      col("status", "Status", "status"),
    ],

    fields: [
      {
        name: "brand",
        label: "Brand",
        type: "select",
        from: "brands.brandName",
        required: true,
      },
      {
        name: "category",
        label: "Category",
        type: "select",
        from: "categories.categoryName",
        required: true,
      },
      { name: "brandKv", label: "Brand KV", type: "file" },
      {
        name: "portfolioImage",
        label: "Portfolio Image",
        type: "file",
      },
      { name: "feature", label: "Feature", type: "file" },
    ],
  }),

  // 9. PRODUCTS
  m({
    key: "products",
    path: "product",
    title: "Product",
    group: "components",
    actions: [...RV],

    columns: [
      col("name", "Product Name"),
      col("productImage", "Product Image", "image"),
      col("brandCategory", "Brand & Category"),
      col("subCategory", "Sub Category"),
      col("sequenceNumber", "Sequence No"),
      col("size", "Size"),
      col("status", "Status", "status"),
    ],

    fields: [
      { name: "name", label: "Name", required: true },
      {
        name: "userCountries",
        label: "User Countries",
        type: "multiselect",
        from: C,
        required: true,
      },
      {
        name: "description",
        label: "Description",
        required: true,
      },
      {
        name: "arabicDescription",
        label: "Arabic Description",
        required: true,
        dir: "rtl",
      },
      {
        name: "productStatus",
        label: "Product Status",
        type: "select",
        from: "data-setup.name?type=product status",
        required: true,
      },
      {
        name: "barCode",
        label: "Bar Code",
        required: true,
      },
      {
        name: "countryOrigin",
        label: "Country of Origin",
        type: "select",
        from: C,
        required: true,
      },
      {
        name: "brandCategory",
        label: "Brand & Category",
        type: "select",
        from: "brand-category.label",
        required: true,
      },
      {
        name: "productImage",
        label: "Product Image",
        type: "file",
        required: true,
      },
      {
        name: "size",
        label: "Size",
        type: "select",
        options: SIZES,
      },
      {
        name: "subCategory",
        label: "Sub Category",
        type: "select",
        from: "subcategories.subCategoryName",
        required: true,
      },
      {
        name: "shelfLife",
        label: "Shelf Life",
        required: true,
      },
      {
        name: "configuration",
        label: "Configuration",
        type: "select",
        from: "data-setup.name?type=configuration",
        required: true,
      },
      {
        name: "sequenceNumber",
        label: "Sequence Number",
        type: "number",
      },
      {
        name: "mslMatrix",
        label: "Store size listing",
        type: "matrix",
        rows: MSL_ROWS,
        full: true,
      },
      {
        name: "featureBenefit",
        label: "Feature / Advantage / Benefit",
        type: "rich",
        required: true,
        full: true,
      },
    ],
  }),

  // 10. STORES
  m({
    key: "stores",
    path: "store",
    title: "Store",
    group: "components",
    actions: [],
    noCreate: true,
    toggle: true,

    columns: [
      col("storeName", "Store Name"),
      col("country", "Country"),
      col("status", "Status", "status"),
    ],

    fields: [
      { name: "storeName", label: "Store Name", required: true },
      {
        name: "country",
        label: "Country",
        type: "select",
        from: C,
      },
    ],
  }),

  // 11. NOTIFICATIONS
  m({
    key: "notifications",
    path: "notification",
    title: "Notification",
    group: "components",

    columns: [
      col("title", "Title"),
      col("content", "Content", "html"),
      col("color", "Type"),
      col("dateFrom", "Date From"),
      col("dateTo", "Date To"),
      col("status", "Status", "status"),
    ],

    fields: [
      {
        name: "title",
        label: "Title",
        required: true,
        full: true,
      },
      {
        name: "content",
        label: "Content",
        type: "rich",
        required: true,
        full: true,
      },
      {
        name: "color",
        label: "Color",
        type: "select",
        options: ["Green", "Red"],
      },
      {
        name: "dateFrom",
        label: "Date From",
        type: "date",
        required: true,
      },
      {
        name: "dateTo",
        label: "Date To",
        type: "date",
        required: true,
      },
    ],
  }),

  // 12. SUPPORT FORMS
  m({
    key: "support-forms",
    path: "support-form",
    title: "Support Form",
    group: "components",
    actions: ["view"],
    noCreate: true,
    noStatus: true,

    columns: [
      col("name", "Name"),
      col("description", "Description"),
      col("location", "Location"),
      col("email", "Email"),
      col("mobile", "Mobile"),
    ],

    fields: [
      { name: "name", label: "Name" },
      {
        name: "description",
        label: "Description",
        type: "textarea",
        full: true,
      },
      { name: "location", label: "Location" },
      { name: "email", label: "Email" },
      { name: "mobile", label: "Mobile" },
    ],
  }),

  // 13. MESSAGES
  m({
    key: "messages",
    path: "message",
    title: "Message",
    group: "components",

    columns: [
      col("title", "Title"),
      col("brandCategory", "Brand & Category"),
      col("startDate", "Start Date"),
      col("endDate", "End Date"),
      col("status", "Status", "status"),
    ],

    fields: [
      { name: "title", label: "Title", required: true },
      {
        name: "brandCategory",
        label: "Brand & Category",
        type: "select",
        from: "brand-category.label",
        required: true,
      },
      {
        name: "startDate",
        label: "Start Date",
        type: "date",
        required: true,
      },
      {
        name: "endDate",
        label: "End Date",
        type: "date",
        required: true,
      },
      {
        name: "content",
        label: "Message",
        type: "rich",
        full: true,
      },
    ],
  }),

  // 14. DIRECT MAILER
  m({
    key: "direct-mailer",
    path: "direct-mailer",
    title: "Direct Mailer",
    group: "components",
    single: true,
    noStatus: true,
    actions: [],
    noCreate: true,

    columns: [],

    fields: [
      {
        name: "recipients",
        label: "Bulk upload (CSV of e-mails)",
        type: "file",
        full: true,
      },
      {
        name: "email",
        label: "E-mail",
        type: "email",
        required: true,
      },
      {
        name: "date",
        label: "Date",
        type: "date",
        required: true,
      },
      {
        name: "subject",
        label: "Subject",
        required: true,
        full: true,
      },
      {
        name: "message",
        label: "Message Content",
        type: "rich",
        required: true,
        full: true,
      },
    ],
  }),

  // 15. PLANOGRAMS
  m({
    key: "planograms",
    path: "planogram",
    title: "Planogram",
    group: "components",

    columns: [
      col("brandCategory", "Brand-Category"),
      col("focusImage", "Focus Image", "image"),
      col("notesImage", "Notes Image", "image"),
      col("status", "Status", "status"),
      col("sequenceNumber", "Sequence No"),
    ],

    fields: [
      {
        name: "notesContent",
        label: "Notes Content",
        type: "rich",
        full: true,
      },
      {
        name: "brandCategory",
        label: "Brand-Category",
        type: "select",
        from: "brand-category.label",
        required: true,
      },
      {
        name: "planogramType",
        label: "Planogram Type",
        type: "select",
        options: ["Standard", "Custom"],
        required: true,
      },
      {
        name: "focusImage",
        label: "Focus Image",
        type: "file",
        required: true,
      },
      {
        name: "notesImage",
        label: "Notes Image",
        type: "file",
      },
      {
        name: "country",
        label: "Country",
        type: "select",
        from: C,
        required: true,
      },
      {
        name: "sequenceNumber",
        label: "Sequence Number",
        type: "number",
        required: true,
      },
      {
        name: "planogramDocument",
        label: "Planogram Document",
        type: "file",
      },
    ],
  }),
];

// Safe module lookup helpers
export const byPath = (path?: string): Module | undefined =>
  modules.find((module) => module.path === path);

export const byKey = (key: string): Module => {
  const module = modules.find((item) => item.key === key);

  if (!module) {
    throw new Error(`CMS module not found: "${key}"`);
  }

  return module;
};
