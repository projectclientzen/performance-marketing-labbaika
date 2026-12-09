import { describe, expect, it, vi } from "vitest";
import { getClaimsUser } from "./claims";

function client(result: unknown) {
  const getClaims = vi.fn().mockResolvedValue(result);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { supabase: { auth: { getClaims } } as any, getClaims };
}

describe("getClaimsUser", () => {
  it("mengembalikan id dan email dari klaim", async () => {
    const { supabase } = client({ data: { claims: { sub: "u1", email: "a@b.c" } }, error: null });
    expect(await getClaimsUser(supabase)).toEqual({ id: "u1", email: "a@b.c" });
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
