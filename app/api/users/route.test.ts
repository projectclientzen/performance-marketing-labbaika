import { beforeEach, describe, expect, it, vi } from "vitest";

const getAuthedAppUser = vi.fn();
const update = vi.fn();
vi.mock("@/lib/auth/session", () => ({ getAuthedAppUser: () => getAuthedAppUser() }));

import { POST, PATCH, DELETE } from "./route";

const SELF = "11111111-1111-1111-1111-111111111111";
const OTHER = "22222222-2222-2222-2222-222222222222";

function as(role: string) {
  getAuthedAppUser.mockResolvedValue({
    user: { id: SELF },
    appUser: { id: SELF, brand_id: "b", role },
    supabase: { from: () => ({ update }) },
  });
}
const json = (method: string, body: unknown) =>
  new Request("http://x/api/users", { method, body: JSON.stringify(body) });

describe("/api/users — tulis hanya owner", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(["advertiser", "hrd", "cs"])("%s ditolak 403 di POST/PATCH/DELETE", async (role) => {
    as(role);
    expect((await POST(json("POST", { role: "owner" }))).status).toBe(403);
    expect((await PATCH(json("PATCH", { id: OTHER, role: "owner" }))).status).toBe(403);
    expect((await DELETE(new Request(`http://x/api/users?id=${OTHER}`, { method: "DELETE" }))).status).toBe(403);
    expect(update).not.toHaveBeenCalled();
  });

  it("owner tidak bisa mengubah role atau status dirinya sendiri", async () => {
    as("owner");
    const r1 = await PATCH(json("PATCH", { id: SELF, role: "cs" }));
    const r2 = await PATCH(json("PATCH", { id: SELF, is_active: false }));
    expect(r1.status).toBe(422);
    expect(r2.status).toBe(422);
    expect(update).not.toHaveBeenCalled();
  });

  it("owner bisa mengubah user lain", async () => {
    as("owner");
    update.mockReturnValue({
      eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: { id: OTHER }, error: null }) }) }),
    });
    const r = await PATCH(json("PATCH", { id: OTHER, role: "cs" }));
    expect(r.status).toBe(200);
    expect(update).toHaveBeenCalledWith({ role: "cs" });
  });

  it("owner tidak bisa menghapus dirinya sendiri", async () => {
    as("owner");
    const r = await DELETE(new Request(`http://x/api/users?id=${SELF}`, { method: "DELETE" }));
    expect(r.status).toBe(422);
  });
});
