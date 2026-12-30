"use client";

import { ArtworkPhoto } from "@/components/artwork-photo";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import type { ArtworkItem } from "@/lib/types";

import { uniqueImages, type HomePhoto } from "@/lib/home-photos";

type AuthState = "loading" | "authenticated" | "anonymous";
function normalizeImagePath(value: string): string {
  if (!value) return "";
  if (value.startsWith("http://") || value.startsWith("https://")) return value;
  return value.startsWith("/") ? value : `/${value}`;
}

export default function AdminHomePage() {
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [password, setPassword] = useState("");
  const [items, setItems] = useState<ArtworkItem[]>([]);
  const [home, setHome] = useState<HomePhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadItems() {
    const response = await fetch("/api/admin/home", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Could not load projects");
    }
    const data = (await response.json()) as { items: ArtworkItem[]; photos: HomePhoto[] };
    setItems(data.items);
    setHome(data.photos);
  }

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const response = await fetch("/api/admin/session", { cache: "no-store" });
        const data = (await response.json()) as { authenticated: boolean };
        if (cancelled) return;

        if (!data.authenticated) {
          setAuthState("anonymous");
          return;
        }

        await loadItems();
        if (!cancelled) setAuthState("authenticated");
      } catch {
        if (!cancelled) setAuthState("anonymous");
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  function changePhotos(next: HomePhoto[]) {
    setNotice("");
    setError("");
    setHome(next);
  }

  function replacePhoto(index: number, photo: HomePhoto) {
    changePhotos(home.map((entry, i) => i === index ? photo : entry));
  }

  function movePhoto(index: number, destination: number) {
    const next = [...home];
    const [photo] = next.splice(index, 1);
    next.splice(destination, 0, photo);
    changePhotos(next);
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });

    if (!response.ok) {
      setError("Invalid password");
      return;
    }

    setPassword("");
    try {
      await loadItems();
      setAuthState("authenticated");
    } catch {
      setError("Could not load homepage photos. Please try again.");
    }
  }

  async function handleSave() {
    setError("");
    setNotice("");

    if (home.some((photo) => !photo.image)) {
      setError("Select an image for every photo or remove the empty slots.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/admin/home", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(home)
      });
      if (!response.ok) {
        throw new Error("Homepage update failed");
      }

      setNotice("Homepage photos updated.");
    } catch {
      setError("Could not save homepage photos.");
    } finally {
      setSaving(false);
    }
  }

  if (authState === "loading") {
    return <div className="min-h-screen bg-zinc-50 p-6 text-zinc-700">Loading admin...</div>;
  }

  if (authState === "anonymous") {
    return (
      <div className="min-h-screen bg-zinc-100 p-4 sm:p-8">
        <form onSubmit={handleLogin} className="mx-auto mt-20 w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-semibold text-zinc-900">Portfolio Admin</h1>
          <p className="mt-1 text-sm text-zinc-500">Sign in to manage homepage photos.</p>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-4 w-full rounded-lg border border-zinc-300 px-3 py-2 outline-none ring-0 focus:border-zinc-500"
            placeholder="Password"
            required
          />
          <button className="mt-4 w-full rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-800">Sign in</button>
          {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
        </form>
      </div>
    );
  }

  function renderSlot(value: HomePhoto, slot: number) {
    const title = `Photo ${slot + 1}`;
    const selectedProject = items.find((item) => item.id === value.projectId);
    const imageOptions = uniqueImages(selectedProject);

    return (
      <div key={slot} className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>

        <label className="mt-4 block text-sm text-zinc-700">
          Project
          <select
            value={value.projectId}
            onChange={(event) => {
              const projectId = event.target.value;
              const images = uniqueImages(items.find((item) => item.id === projectId));
              const image = images.find((src) => !home.some((photo) => photo.image === src));
              replacePhoto(slot, { projectId, image: image || images[0] || "" });
            }}
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
          >
            <option value="">Select project</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} ({item.category})
              </option>
            ))}
          </select>
        </label>

        <label className="mt-3 block text-sm text-zinc-700">
          Photo
          <select
            value={value.image}
            onChange={(event) => replacePhoto(slot, { ...value, image: event.target.value })}
            disabled={!value.projectId}
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 disabled:bg-zinc-100"
          >
            <option value="">Select image</option>
            {imageOptions.map((image) => (
              <option key={image} value={image}>
                {image.split("/").pop()}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
          {value.image ? (
            <ArtworkPhoto sizes="(max-width: 575px) 100vw, 350px" src={normalizeImagePath(value.image)} alt={`${title} preview`} className="aspect-[3/2] w-full object-contain" />
          ) : (
            <div className="grid aspect-[3/2] w-full place-items-center rounded-lg border border-dashed border-zinc-300 text-sm text-zinc-500">
              No image selected
            </div>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <button type="button" disabled={slot === 0} onClick={() => movePhoto(slot, slot - 1)}
            className="disabled:opacity-30" aria-label={`Move ${title} earlier`}>← Earlier</button>
          <button type="button" disabled={slot === home.length - 1} onClick={() => movePhoto(slot, slot + 1)}
            className="disabled:opacity-30" aria-label={`Move ${title} later`}>Later →</button>
          <button type="button" className="ml-auto text-red-600" aria-label={`Remove ${title}`}
            onClick={() => changePhotos(home.filter((_, i) => i !== slot))}>Remove</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-900">Homepage Photos</h1>
            <p className="mt-1 text-sm text-zinc-500">Choose photos from published projects and arrange them in display order.</p>
          </div>
          <Link href="/admin" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
            Back to projects
          </Link>
        </header>

        {notice ? <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p> : null}
        {error ? <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

        <fieldset disabled={saving} className="grid min-w-0 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {home.map(renderSlot)}
        </fieldset>

        <div className="flex flex-wrap gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
          <button
            type="button"
            disabled={saving}
            onClick={() => changePhotos([...home, { projectId: "", image: "" }])}
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100"
          >
            Add photo
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save homepage photos"}
          </button>
        </div>
      </div>
    </div>
  );
}
