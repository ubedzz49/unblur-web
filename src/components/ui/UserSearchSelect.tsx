"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchUsers } from "@/lib/queries/users";
import styles from "./Input.module.css";
import selectStyles from "./UserSearchSelect.module.css";

interface UserSearchSelectProps {
  label: string;
  placeholder?: string;
  error?: string;
  // the selected user, or null once cleared -- callers read `.id` for the API call and
  // `.username`/`.name` for display, so nothing downstream needs a raw uuid typed by hand
  value: { id: string; username: string; name: string | null } | null;
  onChange: (user: { id: string; username: string; name: string | null } | null) => void;
  // excludes an id from the results -- e.g. a GD vote form shouldn't offer the voter themselves
  excludeUserId?: string;
}

// Searchable typeahead dropdown for picking a user by username/name instead of typing a raw
// user-id UUID -- replaces every free-text "user id" input in the app (GD vote form, admin
// "send notification"). Debounces its own input against the 2-char-minimum search API.
export function UserSearchSelect({
  label,
  placeholder = "Search by username or name…",
  error,
  value,
  onChange,
  excludeUserId,
}: UserSearchSelectProps) {
  const [query, setQuery] = useState(value ? `@${value.username}` : "");
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: results, isFetching } = useSearchUsers(isOpen ? query : "");
  const filteredResults = (results ?? []).filter((u) => u.id !== excludeUserId);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSelect(user: { id: string; username: string; name: string | null }) {
    onChange(user);
    setQuery(`@${user.username}`);
    setIsOpen(false);
  }

  function handleInputChange(newQuery: string) {
    setQuery(newQuery);
    setIsOpen(true);
    if (value) onChange(null); // typing again invalidates the previous selection
  }

  return (
    <div className={styles.field} ref={containerRef}>
      <label className={styles.label}>{label}</label>
      <div className={selectStyles.wrapper}>
        <input
          className={[styles.input, error ? styles.inputError : ""].filter(Boolean).join(" ")}
          placeholder={placeholder}
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => setIsOpen(true)}
          aria-invalid={Boolean(error)}
        />
        {isOpen && query.trim().length >= 2 && (
          <div className={selectStyles.dropdown}>
            {isFetching && <div className={selectStyles.status}>Searching…</div>}
            {!isFetching && filteredResults.length === 0 && (
              <div className={selectStyles.status}>No users found</div>
            )}
            {filteredResults.map((user) => (
              <button
                key={user.id}
                type="button"
                className={selectStyles.option}
                onClick={() => handleSelect(user)}
              >
                <span className={selectStyles.optionUsername}>@{user.username}</span>
                {user.name && <span className={selectStyles.optionName} translate="no">{user.name}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      {error && <p className={styles.errorText}>{error}</p>}
    </div>
  );
}
