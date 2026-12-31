// Just the collection calls db.ts makes: findOneAndUpdate and updateOne with $set, on an in-memory map.
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function fakePlayers(seed: any[] = []) {
  const docs = new Map<string, any>(seed.map((d) => [d._id, structuredClone(d)]));
  const match = (d: any, f: any) => !!d && Object.entries(f).every(([k, v]: any) => (v && typeof v === "object" && "$ne" in v ? d[k] !== v.$ne : d[k] === v));
  return {
    docs,
    fail: false,
    async findOneAndUpdate(filter: any, update: any, opt: any = {}) {
      if (this.fail) throw new Error("database down");
      const d = docs.get(filter._id);
      if (!match(d, filter)) {
        if (!opt.upsert || d) return null;
        docs.set(filter._id, { _id: filter._id, ...structuredClone(update.$set) });
        return structuredClone(docs.get(filter._id));
      }
      const before = structuredClone(d);
      Object.assign(d, structuredClone(update.$set));
      return opt.returnDocument === "before" ? before : structuredClone(d);
    },
    async updateOne(filter: any, update: any) {
      if (this.fail) throw new Error("database down");
      const d = docs.get(filter._id);
      if (!match(d, filter)) return { matchedCount: 0 };
      Object.assign(d, structuredClone(update.$set));
      return { matchedCount: 1 };
    },
  };
}
