import { beforeEach, describe, expect, it, vi } from "vitest";

const single = vi.fn();
const getClaims = vi.fn();
const from = vi.fn(() => ({ select: () => ({ eq: () => ({ single }) }) }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims }, from }),
}));

import { getAuthedAppUser } from "./session";

describe("getAuthedAppUser", () => {
  beforeEach(() => vi.clearAllMocks());

  it("tanpa sesi: user null dan tidak query app_users", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    const r = await getAuthedAppUser();
    expect(r.user).toBeNull();
    expect(r.appUser).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it("dengan sesi: user {id,email} dari klaim, appUser dari app_users", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "u1", email: "o@x.id" } }, error: null });
    single.mockResolvedValue({ data: { id: "u1", role: "owner" } });
    const r = await getAuthedAppUser();
    expect(r.user).toEqual({ id: "u1", email: "o@x.id" });
    expect(r.appUser).toEqual({ id: "u1", role: "owner" });
    expect(from).toHaveBeenCalledWith("app_users");
  });
});
