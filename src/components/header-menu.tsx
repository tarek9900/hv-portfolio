"use client";

import { useRef, useState } from "react";

export function HeaderMenu() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  return (
    <div
      className="header-menu"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <div className="menu-control">
        <button
          ref={toggle}
          className="menu-toggle"
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="primary-menu"
          onClick={() => setOpen(!open)}
        >
          <i aria-hidden="true" className={open ? "icon ion-md-close" : "icon ion-md-menu"} />
        </button>
      </div>
      <nav id="primary-menu" aria-label="Main" className={open ? "show-menu open" : "show-menu"}>
        <ul className="main-menu text-right">
          <li><a href="/portfolio">Portfolio</a></li>
          <li><a href="/contact">Contact</a></li>
        </ul>
      </nav>
    </div>
  );
}
