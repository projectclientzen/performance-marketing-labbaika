import { describe, expect, it, vi } from "vitest";
import { getClaimsUser } from "./claims";

function client(result: unknown) {
  const getClaims = vi.fn().mockResolvedValue(result);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { supabase: { auth: { getClaims } } as any, getClaims };
}

const hook = { app_role: "owner", app_brand_id: "b1", app_active: true, app_full_name: "Owner" };

describe("getClaimsUser", () => {
  it("mengembalikan id dan email dari klaim, profile null tanpa claim hook", async () => {
    const { supabase } = client({ data: { claims: { sub: "u1", email: "a@b.c" } }, error: null });
    expect(await getClaimsUser(supabase)).toEqual({ id: "u1", email: "a@b.c", profile: null });
  });

  it("membaca profil dari claim app_* (hook 034)", async () => {
    const { supabase } = client({ data: { claims: { sub: "u1", ...hook } }, error: null });
    expect((await getClaimsUser(supabase))?.profile).toEqual({
      id: "u1", brand_id: "b1", full_name: "Owner", role: "owner", is_active: true,
    });
  });

  it.each([
    ["role tak dikenal", { ...hook, app_role: "superadmin" }],
    ["brand kosong", { ...hook, app_brand_id: "" }],
    ["active bukan boolean", { ...hook, app_active: "true" }],
    ["nama hilang", { app_role: "owner", app_brand_id: "b1", app_active: true }],
  ])("profile null bila claim tidak lengkap/valid: %s", async (_label, extra) => {
    const { supabase } = client({ data: { claims: { sub: "u1", ...extra } }, error: null });
    expect((await getClaimsUser(supabase))?.profile).toBeNull();
  });

  it("null bila tidak ada sesi / error / sub kosong", async () => {
    expect(await getClaimsUser(client({ data: null, error: null }).supabase)).toBeNull();
    expect(await getClaimsUser(client({ data: null, error: new Error("x") }).supabase)).toBeNull();
    expect(await getClaimsUser(client({ data: { claims: {} }, error: null }).supabase)).toBeNull();
  });

  it("hanya satu panggilan getClaims", async () => {
    const { supabase, getClaims } = client({ data: { claims: { sub: "u1" } }, error: null });
    await getClaimsUser(supabase);
    expect(getClaims).toHaveBeenCalledTimes(1);
  });
});
