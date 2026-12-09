
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { api } from "./api";
import type { Field } from "./types";

// ======================================================
// TOAST NOTIFICATIONS
// ======================================================

type ToastKind = "ok" | "err";

type ToastMessage = {
  msg: string;
  kind: ToastKind;
};

const ToastCtx = createContext<
  (msg: string, kind?: ToastKind) => void
>(() => {});

export const useToast = () => useContext(ToastCtx);

export function ToastProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(
    (msg: string, kind: ToastKind = "ok") => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      setToast({ msg, kind });

      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, 3500);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <ToastCtx.Provider value={show}>
      {children}

      {toast && (
        <div
          className={`toast ${toast.kind}`}
          role="status"
          aria-live="polite"
        >
          {toast.msg}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

// ======================================================
// HTML SANITIZATION
// ======================================================

// Allow only basic formatting tags from the rich text editor.
const ALLOWED_TAGS = new Set([
  "P",
  "BR",
  "B",
  "STRONG",
  "I",
  "EM",
  "U",
  "UL",
  "OL",
  "LI",
  "A",
  "BLOCKQUOTE",
  "H1",
  "H2",
  "H3",
  "H4",
  "DIV",
]);

function isSafeUrl(url: string): boolean {
  const value = url.trim();

  if (!value) return false;

  // Allow relative links.
  if (
    value.startsWith("/") ||
    value.startsWith("#") ||
    value.startsWith("./") ||
    value.startsWith("../")
  ) {
    return true;
  }

  try {
    const parsed = new URL(value, window.location.origin);

    return [
      "http:",
      "https:",
      "mailto:",
      "tel:",
    ].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function sanitize(html: string): string {
  if (!html) return "";

  const doc = new DOMParser().parseFromString(
    html,
    "text/html"
  );

  const cleanNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || "");
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const element = node as HTMLElement;

    // Remove unsupported elements and their contents.
    if (!ALLOWED_TAGS.has(element.tagName)) {
      return null;
    }

    const cleanElement = document.createElement(
      element.tagName.toLowerCase()
    );

    // Only links are allowed to retain an attribute.
    if (element.tagName === "A") {
      const href = element.getAttribute("href");

      if (href && isSafeUrl(href)) {
        cleanElement.setAttribute("href", href);
        cleanElement.setAttribute("target", "_blank");
        cleanElement.setAttribute(
          "rel",
          "noopener noreferrer"
        );
      }
    }

    Array.from(element.childNodes).forEach((child) => {
      const cleaned = cleanNode(child);

      if (cleaned) {
        cleanElement.appendChild(cleaned);
      }
    });

    return cleanElement;
  };

  const output = document.createElement("div");

  Array.from(doc.body.childNodes).forEach((node) => {
    const cleaned = cleanNode(node);

    if (cleaned) {
      output.appendChild(cleaned);
    }
  });

  return output.innerHTML;
}

// ======================================================
// IMAGE THUMBNAIL
// ======================================================

export function Thumb({
  src,
  label,
}: {
  src?: string;
  label?: string;
}) {
  return src ? (
    <img
      className="thumb"
      src={src}
      alt={label || "Preview"}
      loading="lazy"
    />
  ) : (
    <span className="thumb empty" aria-hidden="true">
      {(label || "?").slice(0, 2)}
    </span>
  );
}

// ======================================================
// RICH TEXT EDITOR
// ======================================================

type RichTextProps = {
  value?: string;
  onChange: (value: string) => void;
};

export function RichText({
  value,
  onChange,
}: RichTextProps) {
  const ref = useRef<HTMLDivElement>(null);

  const updateContent = useCallback(() => {
    if (!ref.current) return;

    const cleanHtml = sanitize(ref.current.innerHTML);

    if (ref.current.innerHTML !== cleanHtml) {
      ref.current.innerHTML = cleanHtml;
    }

    onChange(cleanHtml);
  }, [onChange]);

  useEffect(() => {
    if (!ref.current) return;

    const cleanValue = sanitize(value || "");

    if (ref.current.innerHTML !== cleanValue) {
      ref.current.innerHTML = cleanValue;
    }
  }, [value]);

  const cmd = (command: string, argument?: string) => {
    if (!ref.current) return;

    ref.current.focus();

    document.execCommand(
      command,
      false,
      argument
    );

    updateContent();
  };

  const addLink = () => {
    const url = window.prompt(
      "Enter link address (https://...)"
    );

    if (!url) return;

    if (!isSafeUrl(url)) {
      window.alert("Please enter a valid link address.");
      return;
    }

    cmd("createLink", url);
  };

  const ToolbarButton = ({
    command,
    children,
    title,
  }: {
    command: string;
    children: React.ReactNode;
    title: string;
  }) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      onMouseDown={(event) => {
        event.preventDefault();
        cmd(command);
      }}
    >
      {children}
    </button>
  );

  return (
    <div className="rte">
      <div className="rte-bar">
        <ToolbarButton command="bold" title="Bold">
          <b>B</b>
        </ToolbarButton>

        <ToolbarButton command="italic" title="Italic">
          <i>I</i>
        </ToolbarButton>

        <ToolbarButton command="underline" title="Underline">
          <u>U</u>
        </ToolbarButton>

        <ToolbarButton
          command="insertUnorderedList"
          title="Bulleted list"
        >
          • List
        </ToolbarButton>

        <ToolbarButton
          command="insertOrderedList"
          title="Numbered list"
        >
          1. List
        </ToolbarButton>

        <button
          type="button"
          title="Insert link"
          onMouseDown={(event) => {
            event.preventDefault();
            addLink();
          }}
        >
          Link
        </button>

        <ToolbarButton
          command="removeFormat"
          title="Clear formatting"
        >
          Clear
        </ToolbarButton>
      </div>

      <div
        ref={ref}
        className="rte-area"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label="Rich text editor"
        aria-multiline="true"
        onInput={updateContent}
      />
    </div>
  );
}

// ======================================================
// FILE UPLOAD
// ======================================================

type FileInputProps = {
  value?: string;
  onChange: (value: string) => void;
};

function FileInput({
  value,
  onChange,
}: FileInputProps) {
  const toast = useToast();

  const readerRef = useRef<FileReader | null>(null);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (readerRef.current?.readyState === FileReader.LOADING) {
        readerRef.current.abort();
      }
    };
  }, []);

  const pick = (file?: File) => {
    if (!file) return;

    // Maximum upload size: 1 MB.
    const MAX_SIZE = 1_000_000;

    if (file.size > MAX_SIZE) {
      toast(
        "File is over 1 MB. Choose a smaller file.",
        "err"
      );
      return;
    }

    if (file.size === 0) {
      toast("This file is empty.", "err");
      return;
    }

    if (readerRef.current?.readyState === FileReader.LOADING) {
      readerRef.current.abort();
    }

    const reader = new FileReader();

    readerRef.current = reader;
    setLoading(true);

    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange(reader.result);
        toast("File uploaded successfully.", "ok");
      } else {
        toast("Unable to read the selected file.", "err");
      }

      setLoading(false);
    };

    reader.onerror = () => {
      toast("File upload failed. Please try again.", "err");
      setLoading(false);
    };

    reader.onabort = () => {
      setLoading(false);
    };

    reader.readAsDataURL(file);
  };

  const isImage =
    value?.startsWith("data:image/") ||
    (value ? /^https?:\/\/.*\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(value) : false);

  return (
    <div className="file">
      {isImage && value && (
        <img
          className="thumb"
          src={value}
          alt="Uploaded file preview"
        />
      )}

      {value && !isImage && (
        <span className="muted">
          File attached
        </span>
      )}

      <input
        type="file"
        disabled={loading}
        onChange={(event) => {
          pick(event.target.files?.[0]);

          // Allow selecting the same file again.
          event.target.value = "";
        }}
      />

      {loading && (
        <span className="muted">
          Uploading...
        </span>
      )}

      {value && (
        <button
          type="button"
          className="link"
          disabled={loading}
          onClick={() => {
            if (readerRef.current?.readyState === FileReader.LOADING) {
              readerRef.current.abort();
            }

            onChange("");
          }}
        >
          Remove
        </button>
      )}
    </div>
  );
}

// ======================================================
// DYNAMIC DROPDOWN OPTIONS
// ======================================================

export function useOptions(f: Field) {
  const [opts, setOpts] = useState<string[]>(
    f.options || []
  );

  useEffect(() => {
    let cancelled = false;

    // Static options.
    if (!f.from) {
      setOpts(f.options || []);
      return;
    }

    const [path, query] = f.from.split("?");

    const [moduleName, fieldName] = path.split(".");

    if (!moduleName || !fieldName) {
      setOpts([]);
      return;
    }

    const [filterKey, filterValue] = query
      ? query.split("=").map(decodeURIComponent)
      : [];

    setOpts([]);

    api
      .all(moduleName)
      .then((rows) => {
        if (cancelled) return;

        const filtered = rows.filter((row) => {
          const isActive =
            (row.status ?? "Active") === "Active";

          const matchesFilter =
            !filterKey ||
            String(row[filterKey] ?? "") === filterValue;

          return isActive && matchesFilter;
        });

        const options = [
          ...new Set(
            filtered
              .map((row) =>
                String(row[fieldName] ?? "").trim()
              )
              .filter(Boolean)
          ),
        ];

        setOpts(options);
      })
      .catch(() => {
        if (!cancelled) {
          setOpts([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [f.from, f.options]);

  return opts;
}

// ======================================================
// FIELD INPUT COMPONENT
// ======================================================

type FieldInputProps = {
  f: Field;
  value: any;
  onChange: (value: any) => void;
  invalid?: boolean;
};

export function FieldInput({
  f,
  value,
  onChange,
  invalid = false,
}: FieldInputProps) {
  const opts = useOptions(f);

  const generatedId = useId();

  const id = `f-${f.name}-${generatedId}`;

  const cls = `inp${invalid ? " bad" : ""}`;

  const common = {
    id,
    className: cls,
    "aria-invalid": invalid,
    dir: f.dir,
  } as const;

  switch (f.type) {
    // --------------------------------------------------
    // SELECT
    // --------------------------------------------------

    case "select":
      return (
        <select
          {...common}
          value={value ?? ""}
          onChange={(event) =>
            onChange(event.target.value)
          }
        >
          <option value="">
            Select...
          </option>

          {opts.map((option) => (
            <option
              key={option}
              value={option}
            >
              {option}
            </option>
          ))}
        </select>
      );

    // --------------------------------------------------
    // MULTISELECT
    // --------------------------------------------------

    case "multiselect": {
      const selected: string[] = Array.isArray(value)
        ? value
        : [];

      return (
        <div
          className="chips"
          id={id}
          role="group"
          aria-label={f.label}
        >
          {opts.map((option) => {
            const active = selected.includes(option);

            return (
              <button
                type="button"
                key={option}
                className={`chip${active ? " on" : ""}`}
                aria-pressed={active}
                onClick={() => {
                  const nextValue = active
                    ? selected.filter(
                        (item) => item !== option
                      )
                    : [...selected, option];

                  onChange(nextValue);
                }}
              >
                {option}
              </button>
            );
          })}
        </div>
      );
    }

    // --------------------------------------------------
    // RADIO
    // --------------------------------------------------

    case "radio":
      return (
        <div
          className="radios"
          id={id}
          role="group"
          aria-label={f.label}
        >
          {opts.map((option) => (
            <label key={option}>
              <input
                type="radio"
                name={id}
                value={option}
                checked={value === option}
                onChange={() => onChange(option)}
              />

              {option}
            </label>
          ))}
        </div>
      );

    // --------------------------------------------------
    // CHECKBOX
    // --------------------------------------------------

    case "checkbox":
      return (
        <input
          id={id}
          type="checkbox"
          className="chk"
          checked={Boolean(value)}
          aria-invalid={invalid}
          onChange={(event) =>
            onChange(event.target.checked)
          }
        />
      );

    // --------------------------------------------------
    // TEXTAREA
    // --------------------------------------------------

    case "textarea":
      return (
        <textarea
          {...common}
          rows={4}
          value={value ?? ""}
          onChange={(event) =>
            onChange(event.target.value)
          }
        />
      );

    // --------------------------------------------------
    // RICH TEXT
    // --------------------------------------------------

    case "rich":
      return (
        <RichText
          value={value}
          onChange={onChange}
        />
      );

    // --------------------------------------------------
    // FILE UPLOAD
    // --------------------------------------------------

    case "file":
      return (
        <FileInput
          value={value}
          onChange={onChange}
        />
      );

    // --------------------------------------------------
    // COLOR PICKER
    // --------------------------------------------------

    case "color": {
      const colorValue =
        /^#[0-9a-f]{6}$/i.test(value || "")
          ? value
          : "#e1000f";

      return (
        <div className="colorin">
          <input
            type="color"
            aria-label={`${f.label} color picker`}
            value={colorValue}
            onChange={(event) =>
              onChange(event.target.value)
            }
          />

          <input
            {...common}
            type="text"
            value={value ?? ""}
            placeholder="#e1000f"
            onChange={(event) =>
              onChange(event.target.value)
            }
          />
        </div>
      );
    }

    // --------------------------------------------------
    // MATRIX (MSL)
    // --------------------------------------------------

    case "matrix":
      return (
        <table
          className="matrix"
          aria-label={f.label}
        >
          <thead>
            <tr>
              <th scope="col">
                Size
              </th>

              {["Must", "Could", "N/A"].map(
                (option) => (
                  <th
                    key={option}
                    scope="col"
                  >
                    {option}
                  </th>
                )
              )}
            </tr>
          </thead>

          <tbody>
            {(f.rows || []).map(([key, label]) => (
              <tr key={key}>
                <th scope="row">
                  {label}
                </th>

                {["Must", "Could", "N/A"].map(
                  (option) => (
                    <td key={option}>
                      <input
                        type="radio"
                        name={`${id}-${key}`}
                        aria-label={`${label} ${option}`}
                        checked={
                          value?.[key] === option
                        }
                        onChange={() => {
                          onChange({
                            ...(value || {}),
                            [key]: option,
                          });
                        }}
                      />
                    </td>
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      );

    // --------------------------------------------------
    // DEFAULT INPUT
    // --------------------------------------------------

    default:
      return (
        <input
          {...common}
          type={f.type || "text"}
          value={value ?? ""}
          onChange={(event) =>
            onChange(event.target.value)
          }
        />
      );
  }
}
