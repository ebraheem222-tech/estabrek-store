/**
 * The editor's side of a page's draft (backend src/lib/pageDraft.ts): the field
 * values the shopper sees in a language, and the change that undoes each change
 * (worked out one after the other, so a batch that moves things and then removes
 * their old place undoes cleanly).
 */
import type { PageDraft, PageDraftOp, DraftSection, LookEntry, PageTree, PageTreeNode } from "../api/pages.api";

export type Lang = "ar" | "en" | "he";

/** The page's looks for parts of old sections and scenes (the tree root's props.looks). */
export const looksOf = (d: { tree: PageTree } | null | undefined): Record<string, LookEntry> => {
  const out = { ...((d?.tree.root.props?.looks ?? {}) as Record<string, LookEntry>) };
  const walk = (node: PageTreeNode) => { for (const [key, value] of Object.entries((node.props?.partLooks ?? {}) as Record<string, LookEntry>)) out[`n:${node.id}/${key}`] = value; node.children?.forEach(walk); };
  if (d) walk(d.tree.root);
  return out;
};

/** "items.2.question" → ["items", 2, "question"]. */
export const parsePath = (p: string): Array<string | number> => p.split(".").filter(Boolean).map((s) => (/^\d+$/.test(s) ? Number(s) : s));

/** A translation over the main data, as the shop merges it: objects field by field, a list as a whole. */
export function mergeTranslated(base: unknown, over: unknown): unknown {
  if (over === undefined || over === null) return base;
  if (base === undefined || base === null) return over;
  if (Array.isArray(base) || Array.isArray(over)) return Array.isArray(over) ? over : base;
  if (typeof base === "object" && typeof over === "object") {
    const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [k, v] of Object.entries(over as Record<string, unknown>)) if (v !== undefined) out[k] = mergeTranslated((base as Record<string, unknown>)[k], v);
    return out;
  }
  return over;
}

export const getPath = (v: unknown, path: Array<string | number>) => path.reduce<unknown>((at, k) => (at && typeof at === "object" ? (at as Record<string | number, unknown>)[k] : undefined), v);

/** What a section's field says in a language (its translation over the main words). */
export function fieldValue(s: DraftSection | undefined, lang: Lang, main: Lang, path: Array<string | number>): unknown {
  if (!s) return undefined;
  const data = lang === main ? s.data : mergeTranslated(s.data, s.tr?.[lang]);
  return getPath(data, path);
}

/** What only this language's translation holds at the path (undefined = it follows the main words). */
export const ownValue = (s: DraftSection | undefined, lang: Lang, main: Lang, path: Array<string | number>) =>
  lang === main ? getPath(s?.data, path) : getPath(s?.tr?.[lang], path);

/** An element anywhere in the tree, with its parent and its place there. */
export function locate(tree: PageTree, id: string): { node: PageTreeNode; parent: PageTreeNode | null; index: number } | null {
  if (tree.root.id === id) return { node: tree.root, parent: null, index: 0 };
  const walk = (parent: PageTreeNode): ReturnType<typeof locate> => {
    const kids = parent.children ?? [];
    for (let i = 0; i < kids.length; i++) {
      if (kids[i].id === id) return { node: kids[i], parent, index: i };
      const deeper = walk(kids[i]);
      if (deeper) return deeper;
    }
    return null;
  };
  return walk(tree.root);
}

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, Math.trunc(Number(n)) || 0));

/** The change that puts things back as they were before `op` (worked out before it is applied). */
export function inverseOf(op: PageDraftOp, d: PageDraft, main: Lang): PageDraftOp[] {
  const kids = d.tree.root.children ?? [];
  switch (op.op) {
    case "setField": {
      const s = d.sections.find((x) => x.id === op.sectionId);
      const old = ownValue(s, op.lang, main, op.path);
      return [{ ...op, value: old === undefined ? null : old }];
    }
    case "move": {
      if (op.parentId === undefined && kids.some((n) => n.id === op.nodeId)) return [{ op: "move", nodeId: op.nodeId, index: kids.findIndex((n) => n.id === op.nodeId) }];
      const at = locate(d.tree, op.nodeId);
      return at?.parent ? [{ op: "move", nodeId: op.nodeId, parentId: at.parent.id, index: at.index }] : [];
    }
    case "remove": {
      const at = locate(d.tree, op.nodeId);
      if (!at?.parent) return [];
      if (at.node.type === "legacy") return [{ op: "restore", sectionId: String(at.node.props.sectionId) }];
      if (at.node.type === "roseBlock") return [{ op: "placeBlock", block: at.node.props.block as "seasons", index: at.index }];
      return [{ op: "insert", parentId: at.parent.id, index: at.index, node: structuredClone(at.node) }];
    }
    case "insert":
      return [{ op: "remove", nodeId: op.node.id }];
    case "setProps": {
      const at = locate(d.tree, op.nodeId);
      return at ? [{ op: "setProps", nodeId: op.nodeId, props: structuredClone(at.node.props ?? {}), ...(op.controls ? { controls: true } : {}) }] : [];
    }
    case "setName": {
      const at = locate(d.tree, op.nodeId);
      return at ? [{ op: "setName", nodeId: op.nodeId, name: at.node.name ?? null }] : [];
    }
    case "setStyle": {
      const old = locate(d.tree, op.nodeId)?.node.style?.[op.screen];
      return [{ op: "setStyle", nodeId: op.nodeId, screen: op.screen, style: old && typeof old === "object" ? structuredClone(old as Record<string, unknown>) : null }];
    }
    case "setMotion": {
      const old = locate(d.tree, op.nodeId)?.node.motion;
      return [{ op: "setMotion", nodeId: op.nodeId, motion: old ? structuredClone(old) : null }];
    }
    case "restore":
      return [{ op: "remove", nodeId: `s-${op.sectionId}` }];
    case "setVisible": {
      const s = d.sections.find((x) => x.id === op.sectionId);
      return [{ op: "setVisible", sectionId: op.sectionId, visible: s?.isVisible !== false }];
    }
    case "setLookStyle": {
      const old = looksOf(d)[op.target]?.style?.[op.screen];
      return [{ ...op, style: old ? structuredClone(old) : null }];
    }
    case "setLookMotion": {
      const old = looksOf(d)[op.target]?.motion;
      return [{ ...op, motion: old ? structuredClone(old) : null }];
    }
    case "placeBlock": {
      const at = kids.findIndex((n) => n.id === `rb-${op.block}`);
      const back: PageDraftOp[] = [{ op: "placeBlock", block: op.block, index: at >= 0 ? at : null }];
      // A scene taken off the page takes the objects placed over it: they come back with it.
      if (at >= 0 && (op.index === null || op.index === undefined)) (kids[at].children ?? []).forEach((c, i) => back.push({ op: "insert", parentId: kids[at].id, index: i, node: structuredClone(c) }));
      return back;
    }
  }
}

/**
 * The tree after `op`, as the server will make it (without its checks). Changes to
 * the old sections' words and visibility leave the tree as it is.
 */
export function simulate(d: PageDraft, op: PageDraftOp): PageDraft {
  if (!["move", "remove", "insert", "setProps", "setName", "setStyle", "setMotion", "placeBlock", "setLookStyle", "setLookMotion"].includes(op.op)) return d;
  const tree = structuredClone(d.tree);
  tree.root.children ??= [];
  switch (op.op) {
    case "setLookStyle":
    case "setLookMotion": {
      const native = /^n:([A-Za-z0-9_-]{1,40})\/(.+)$/.exec(op.target);
      const owner = native ? locate(tree, native[1])?.node : tree.root;
      if (!owner) return d;
      const field = native ? "partLooks" : "looks", key = native ? native[2] : op.target;
      const looks = { ...((owner.props[field] ?? {}) as Record<string, LookEntry>) };
      const entry: LookEntry = { ...(looks[key] ?? {}), kind: op.kind };
      if (op.op === "setLookStyle") {
        const style = { ...(entry.style ?? {}) };
        if (op.style && Object.keys(op.style).length) style[op.screen] = structuredClone(op.style);
        else delete style[op.screen];
        if (Object.keys(style).length) entry.style = style;
        else delete entry.style;
      } else if (op.motion && Object.keys(op.motion).length) entry.motion = structuredClone(op.motion);
      else delete entry.motion;
      if (entry.style || entry.motion) looks[key] = entry;
      else delete looks[key];
      owner.props = { ...owner.props };
      if (Object.keys(looks).length) owner.props[field] = looks; else delete owner.props[field];
      break;
    }
    case "placeBlock": {
      const kids = tree.root.children;
      const at = kids.findIndex((n) => n.id === `rb-${op.block}`);
      const node = at >= 0 ? kids.splice(at, 1)[0] : { id: `rb-${op.block}`, type: "roseBlock", props: { block: op.block } };
      if (op.index !== null && op.index !== undefined) kids.splice(clamp(op.index, kids.length), 0, node);
      break;
    }
    case "move": {
      const at = locate(tree, op.nodeId);
      const into = op.parentId === undefined ? tree.root : locate(tree, op.parentId)?.node;
      if (!at?.parent || !into?.children) return d;
      at.parent.children!.splice(at.index, 1);
      into.children.splice(clamp(op.index, into.children.length), 0, at.node);
      break;
    }
    case "remove": {
      const at = locate(tree, op.nodeId);
      if (!at?.parent) return d;
      at.parent.children!.splice(at.index, 1);
      break;
    }
    case "insert": {
      const into = locate(tree, op.parentId)?.node;
      // An old section or a scene starts holding objects placed over it.
      if (into && !into.children && (into.type === "legacy" || into.type === "roseBlock")) into.children = [];
      if (!into?.children) return d;
      into.children.splice(clamp(op.index, into.children.length), 0, structuredClone(op.node));
      break;
    }
    case "setProps": {
      const at = locate(tree, op.nodeId);
      if (!at) return d;
      if (at.node.type === "page" && op.controls) {
        const props = { ...at.node.props };
        for (const key of ["interactions", "cardDesign"]) {
          if (Object.hasOwn(op.props, key)) props[key] = structuredClone(op.props[key]); else delete props[key];
        }
        at.node.props = props; break;
      }
      // The page's cursor or look switcher alone (null takes it off), as the server keeps the page's other settings.
      const own = at.node.type === "page" ? (["cursor", "switcher"] as const).find((k) => Object.hasOwn(op.props, k)) : undefined;
      if (own) {
        const props = { ...at.node.props };
        const v = op.props[own];
        if (v && typeof v === "object" && !Array.isArray(v)) props[own] = structuredClone(v); else delete props[own];
        at.node.props = props; break;
      }
      at.node.props = structuredClone(op.props);
      break;
    }
    case "setName": {
      const at = locate(tree, op.nodeId);
      if (!at) return d;
      if (op.name?.trim()) at.node.name = op.name.trim().slice(0, 60);
      else delete at.node.name;
      break;
    }
    case "setStyle": {
      const at = locate(tree, op.nodeId);
      if (!at) return d;
      const style: Record<string, unknown> = { ...(at.node.style ?? {}) };
      if (op.style && Object.keys(op.style).length) style[op.screen] = structuredClone(op.style);
      else delete style[op.screen];
      if (Object.keys(style).length) at.node.style = style;
      else delete at.node.style;
      break;
    }
    case "setMotion": {
      const at = locate(tree, op.nodeId);
      if (!at) return d;
      if (op.motion && Object.keys(op.motion).length) at.node.motion = structuredClone(op.motion);
      else delete at.node.motion;
      break;
    }
  }
  return { ...d, tree };
}

/** How to take back a batch of changes: each one's undo, worked out on the page as it is by then, last first. */
export function undoOf(ops: PageDraftOp[], d: PageDraft, main: Lang): PageDraftOp[] {
  const steps: PageDraftOp[][] = [];
  let at = d;
  for (const op of ops) {
    steps.push(inverseOf(op, at, main));
    at = simulate(at, op);
  }
  return steps.reverse().flat();
}

/** An undo/redo list: each entry is what was done and how to take it back. */
export type HistoryEntry = { label: string; ops: PageDraftOp[]; undo: PageDraftOp[] };
export class History {
  done: HistoryEntry[] = [];
  undone: HistoryEntry[] = [];
  push(e: HistoryEntry) {
    this.done.push(e);
    if (this.done.length > 100) this.done.shift();
    this.undone = [];
  }
  takeUndo() {
    const e = this.done.pop();
    if (e) this.undone.push(e);
    return e ?? null;
  }
  takeRedo() {
    const e = this.undone.pop();
    if (e) this.done.push(e);
    return e ?? null;
  }
  /** A change that failed on the server comes off the list again. */
  drop(e: HistoryEntry) {
    this.done = this.done.filter((x) => x !== e);
    this.undone = this.undone.filter((x) => x !== e);
  }
}
