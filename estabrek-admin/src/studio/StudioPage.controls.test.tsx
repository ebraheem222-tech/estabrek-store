import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
import {MemoryRouter,Route,Routes} from "react-router-dom";
import StudioPage from "./StudioPage";
import {api} from "../api/http";
import {authStore} from "../store/auth.store";
import {newElement} from "./columns";
import {setLangForTests} from "../lib/lang";
import type {PageTreeNode} from "../api/pages.api";
import type {StoreThemeChoice} from "./storeThemes";

const originalAdapter=api.defaults.adapter;
const originalScroll=Object.getOwnPropertyDescriptor(HTMLElement.prototype,"scrollIntoView");
let client:QueryClient;
let choice:StoreThemeChoice|null=null;
let savedHeaders:Record<string,unknown>[]=[];
let publishedBodies:Record<string,unknown>[]=[];
let publishFailure:string|null=null;
let pageReads=0;
const pageId="editor-controls-test";
const drawing={...newElement("svg","en",()=>"drawing"),name:"Test drawing"};
const model={...newElement("model3d","en",()=>"model"),name:"Test model"};
const nodes:PageTreeNode[]=[drawing,model,{id:"copy",type:"text",props:{text:{en:"Copy"}}},{id:"photo",type:"image",props:{src:"/uploads/test.webp"}},{id:"questions",type:"accordion",name:"Test questions",props:{items:[{q:{en:"Question"},a:{en:"Answer"}}]}}];
const tree={version:1,root:{id:"page",type:"page",props:{},children:[{id:"section",type:"section",name:"Test section",props:{},children:nodes}]}};
beforeEach(()=>{
  choice=null;savedHeaders=[];publishedBodies=[];publishFailure=null;pageReads=0;
  vi.stubGlobal("ResizeObserver",class {observe(){} unobserve(){} disconnect(){}});
  Object.defineProperty(HTMLElement.prototype,"scrollIntoView",{configurable:true,value:vi.fn()});
  localStorage.setItem("admin-lang","en");
  // These were written on the editor's two side columns; the one panel has its own tests at the end.
  localStorage.setItem("studio.panels","two");
  // …and on the Add panel's long list (AddPanel.doors.test.tsx holds the doors).
  localStorage.setItem("studio.add","list");
  // …with the tools under the page all out, and the first-time card seen (editorMode.ts, plan ر7: its own tests).
  localStorage.setItem("studio.canvasTools","out");
  localStorage.setItem("studio.welcomed","1");
  setLangForTests("en");
  client=new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false}}});
  client.setQueryData(["store-themes"],[]);
  client.setQueryData(["store-themes","full"],{themes:[],models:[],fonts:[]});
  authStore.setAdmin({id:"fixture-owner",email:"owner@example.test",role:"SUPERADMIN",owner:true} as never);
  api.defaults.adapter=async config=>{
    const path=String(config.url).split("?")[0];
    if(path.endsWith(`/pages/${pageId}`)) pageReads++;
    if(path.endsWith("/draft/publish")) {
      publishedBodies.push(JSON.parse(config.data));
      if(publishFailure) throw {response:{status:publishFailure === "COMMERCE_PAGE_INVALID" ? 422 : 409,data:{error:publishFailure,...(publishFailure === "COMMERCE_PAGE_INVALID" ? {issues:[{code:"REQUIRED_COMMERCE_OBJECT",nodeType:"cartCheckout",count:0}]} : {})}},config};
    }
    if(path.endsWith("/settings") && config.method!=="get"){
      const body=JSON.parse(config.data);
      savedHeaders.push(body.header);
      choice=body.header.storeTheme;
    }
    const data=path.endsWith("/draft/publish")?{ok:true,format:2,publication:{status:"PUBLISHED",slug:"/",publishAt:null,unpublishAt:null,state:"live",public:true},delivery:{state:"delivered",targets:[]}}:
      path.endsWith("/preview-token")?{token:"fixture-only",expiresAt:new Date(Date.now()+1800000).toISOString()}:
      path.endsWith("/draft")?{draft:{version:1,rev:1,baseHash:"local",sections:[],trash:[],startedAt:"",updatedAt:"",tree},main:"en"}:
      path.endsWith("/tree")?{format:2,tree,saved:true}:
      path.endsWith("/site-styles")?{styles:[],draft:null}:
      path.endsWith("/settings")?{header:{identity:{industry:"fashion",audience:"women"},privateThemes:["rose"],storeTheme:choice},languages:{default:"en",enabled:["en"]}}:
      path.endsWith(`/pages/${pageId}`)?{id:pageId,name:"Fixture",slug:"/",status:"DRAFT",kind:"page",sections:[],format:2}:
      path.includes("/models")?{items:[],maxBytes:1000000}:
      path.includes("background-removal")?{cloudinary:{on:false,ready:false,transformations:0}}:[];
    return {data:structuredClone(data),status:200,statusText:"OK",headers:{},config};
  };
});
afterEach(()=>{
  cleanup();client.clear();api.defaults.adapter=originalAdapter;localStorage.clear();vi.unstubAllGlobals();setLangForTests("ar");
  if(originalScroll) Object.defineProperty(HTMLElement.prototype,"scrollIntoView",originalScroll);
  else Reflect.deleteProperty(HTMLElement.prototype,"scrollIntoView");
});
async function open(){
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[`/studio/${pageId}`]}><Routes><Route path="/studio/:id" element={<StudioPage/>}/></Routes></MemoryRouter></QueryClientProvider>);
  // The calm top bar: the page's motion sits under «⋯» (calmBar.tsx).
  await waitFor(()=>expect(screen.getByTestId("studio-more-toggle")).toBeTruthy());
  more();
  await waitFor(()=>expect(screen.getByTestId("studio-page-motion-open")).not.toBeDisabled());
  fireEvent.click(screen.getByTestId("studio-page-motion-open"));
  await waitFor(()=>expect(document.querySelector('[data-testid="studio-layer"][data-node="section"]')).toBeTruthy());
  pick("section");
}
/** Opens the bar's «⋯» menu (the page's motion, the theme, the shortcuts). */
function more(){fireEvent.click(screen.getByTestId("studio-more-toggle"));}
function pick(id:string){const row=document.querySelector(`[data-testid="studio-layer"][data-node="${id}"]`);expect(row).toBeTruthy();fireEvent.click(row!);}
function state(value:string){fireEvent.click(screen.getByTestId("studio-states").querySelector(`[data-state="${value}"]`)!);}

test("publishing sends the reviewed page lifecycle and draft revision along with the explicit choice",async()=>{
  await open(); fireEvent.click(screen.getByTestId("studio-publish"));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button",{name:"Publish"}));
  await waitFor(()=>expect(publishedBodies).toHaveLength(1));
  expect(publishedBodies[0]).toMatchObject({force:false,rev:1,mode:"keep_schedule",republishArchived:false,expectedPublication:{status:"DRAFT",slug:"/",publishAt:null,unpublishAt:null}});
});

test.each(["PUBLICATION_CHANGED","DRAFT_CHANGED"])("%s requires a new review instead of offering to force publication",async code=>{
  publishFailure=code;
  await open();
  const readsBefore=pageReads;
  fireEvent.click(screen.getByTestId("studio-publish"));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button",{name:"Publish"}));
  await waitFor(()=>expect(screen.queryByTestId("page-publish-dialog")).not.toBeInTheDocument());
  expect(pageReads).toBeGreaterThan(readsBefore);
  expect(publishedBodies).toHaveLength(1);
  expect(publishedBodies[0].force).toBe(false);
});
test("a missing commerce object is explained in the editor instead of offering to force publish",async()=>{
  publishFailure="COMMERCE_PAGE_INVALID";
  await open();fireEvent.click(screen.getByTestId("studio-publish"));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button",{name:"Publish"}));
  const issue=await screen.findByTestId("studio-commerce-issues");
  expect(issue).toHaveTextContent("Checkout");
  expect(issue).toHaveTextContent("visible");
  expect(screen.queryByTestId("page-publish-dialog")).not.toBeInTheDocument();
});

test("SVG import and editing stay available while editing hover appearance",async()=>{
  await open();pick("drawing");expect(await screen.findByTestId("studio-svg")).toBeVisible();
  state("hover");expect(screen.getByTestId("studio-svg")).toBeVisible();
  expect(screen.getByTestId("studio-state-panels")).toHaveAttribute("data-state","hover");
});
test("3D content settings stay available in focused appearance",async()=>{
  await open();pick("model");expect(await screen.findByTestId("studio-model3d")).toBeVisible();
  state("focused");expect(screen.getByTestId("studio-model3d")).toBeVisible();
});

test.each(["copy","photo","drawing","model","questions"])("%s exposes independent SVG top/bottom controls across appearance states",async id=>{
  await open();pick(id);
  expect(screen.getByTestId("studio-edge-pick-top")).toBeVisible();
  expect(screen.getByTestId("studio-edge-pick-bottom")).toBeVisible();
  state("hover");expect(screen.getByTestId("studio-edges")).toBeVisible();
});
test("every section exposes its drawings and models without searching the Add menu",async()=>{
  await open();
  const tools=screen.getByTestId("studio-section-objects");
  expect(tools).toBeVisible();
  fireEvent.click(tools.querySelector('[data-node="drawing"]')!);
  expect(await screen.findByTestId("studio-svg")).toBeVisible();
  pick("section");fireEvent.click(screen.getByTestId("studio-section-objects").querySelector('[data-node="model"]')!);
  expect(await screen.findByTestId("studio-model3d")).toBeVisible();
});

test("returning to the current theme explicitly restores its saved mode and custom design",async()=>{
  choice={id:"my-owned-design",mode:"dark",custom:{palette:{dark:{accent:"#22cc88"}},round:1.4}};
  await open();more();fireEvent.click(screen.getByTestId("studio-theme-toggle"));
  fireEvent.click(document.querySelector('[data-testid="studio-theme-option"][data-theme-id="rose"]')!);
  expect(screen.getByTestId("studio-frame").getAttribute("src")).toContain("storeTheme=rose");
  fireEvent.click(document.querySelector('[data-testid="studio-theme-option"][data-theme-id="my-owned-design"]')!);
  const src=new URL(screen.getByTestId("studio-frame").getAttribute("src")!);
  expect(src.searchParams.get("storeTheme")).toBe(choice.id);
  expect(src.searchParams.get("themeMode")).toBe("dark");
  expect(JSON.parse(src.searchParams.get("themeCustom")!)).toEqual(choice.custom);
  expect(screen.getByTestId("studio-theme-save")).toBeDisabled();
});

test("clearing a saved explicit theme mode saves the default and preserves current customisations",async()=>{
  const custom={palette:{dark:{accent:"#22cc88"}},round:1.4};
  choice={id:"my-owned-design",mode:"dark",custom};
  await open();more();fireEvent.click(screen.getByTestId("studio-theme-toggle"));
  fireEvent.click(screen.getByRole("button",{name:"As the store"}));
  expect(screen.getByRole("button",{name:"As the store"})).toHaveAttribute("aria-pressed","true");
  expect(screen.getByTestId("studio-theme-save")).toBeEnabled();
  const src=new URL(screen.getByTestId("studio-frame").getAttribute("src")!);
  expect(src.searchParams.get("storeTheme")).toBe(choice.id);
  expect(src.searchParams.get("themeMode")).toBeNull();
  fireEvent.click(screen.getByTestId("studio-theme-save"));
  fireEvent.click(screen.getByRole("button",{name:"Save"}));
  await waitFor(()=>expect(savedHeaders).toHaveLength(1));
  expect(savedHeaders[0].storeTheme).toEqual({id:"my-owned-design",mode:null,custom});
});

// The calm top bar (docs/cms-editor-comfort-plan.ar.md ر1): one row of what is pressed all the time; the rest under
// a name, or on the preview's edge. Every control the bar had is still there, a press away at most.
const BAR_HOMES:Array<[id:string,home:"bar"|"tools"|"device"|"state"|"more"]>=[
  ["studio-add-toggle","bar"],["studio-undo","bar"],["studio-redo","bar"],["studio-history-toggle","bar"],["studio-draft-state","bar"],["studio-publish","bar"],
  ["studio-canvas-mode-free","tools"],["studio-canvas-mode-flow","tools"],["studio-drag-toggle","tools"],["studio-deep-selection","tools"],["studio-pick-objects","tools"],["studio-motion-live","tools"],["studio-refresh-view","tools"],["studio-zoom","tools"],
  ["studio-page-motion-open","more"],["studio-theme-toggle","more"],["studio-shortcuts-open","more"],["studio-bar-style","more"],
  ["studio-publication","state"],
];
const inside=(holder:string,id:string)=>Boolean(document.querySelector(`[data-testid="${holder}"] [data-testid="${id}"]`));

test("the calm bar keeps every control the bar had: on its one row, on the preview's edge, or under a named menu",async()=>{
  await open();
  const top=screen.getByTestId("studio-top");
  expect(top.dataset.bar).toBe("calm");
  // One row of few: the pages, add, the screen, back and forth with their list, the one search (ر5's «شو بدك تعمل؟»,
  // where the plan's sketch puts it), the draft and publishing, and more.
  // (What a closed menu keeps mounted is not on the row.)
  expect([...top.querySelectorAll("button, a")].filter(el=>!el.closest("[hidden]")).length).toBeLessThanOrEqual(11);
  expect(within(top).getByTestId("studio-cmd-open")).toBeInTheDocument();
  for(const [id,home] of BAR_HOMES){
    if(home==="bar") expect([id,inside("studio-top",id)]).toEqual([id,true]);
    if(home==="tools") expect([id,inside("studio-canvas-tools",id)]).toEqual([id,true]);
  }
  // The screen sizes under the screen's own button, which says the one shown now.
  expect(document.querySelector("[data-device]")).toBeNull();
  fireEvent.click(screen.getByTestId("studio-device-toggle"));
  const sizes=[...screen.getByTestId("studio-device-menu").querySelectorAll<HTMLElement>("[data-device]")];
  expect(sizes.length).toBeGreaterThanOrEqual(4);
  const other=sizes.find(b=>b.getAttribute("aria-pressed")!=="true")!;
  fireEvent.click(other);
  expect(screen.getByTestId("studio-device-now").textContent).toBe(other.textContent);
  // One menu at a time; Escape closes the menu and nothing else.
  more();
  expect(screen.queryByTestId("studio-device-menu")).toBeNull();
  for(const [id,home] of BAR_HOMES) if(home==="more") expect([id,inside("studio-more-menu",id)]).toEqual([id,true]);
  fireEvent.keyDown(window,{key:"Escape"});
  expect(screen.queryByTestId("studio-more-menu")).toBeNull();
  // The page's publication keeps watching while its menu is closed, and shows when it opens.
  expect(inside("studio-state-menu","studio-publication")).toBe(true);
  expect(screen.getByTestId("studio-state-menu")).not.toBeVisible();
  fireEvent.click(screen.getByTestId("studio-state-toggle"));
  expect(screen.getByTestId("studio-state-menu")).toBeVisible();
  expect(within(screen.getByTestId("studio-state-menu")).getByRole("button",{name:"Check public page"})).toBeTruthy();
});

test("the bar as it was is a press away, every control showing at once, and stays so for this browser",async()=>{
  await open();
  more();fireEvent.click(screen.getByTestId("studio-bar-style"));
  const top=screen.getByTestId("studio-top");
  expect(top.dataset.bar).toBe("classic");
  expect(localStorage.getItem("studio.bar")).toBe("classic");
  expect(screen.queryByTestId("studio-canvas-tools")).toBeNull();
  // Everything on the bar itself, the screen sizes too; the publication on its own line under it.
  for(const [id,home] of BAR_HOMES) if(home!=="state") expect([id,inside("studio-top",id)]).toEqual([id,true]);
  expect(top.querySelectorAll("[data-device]").length).toBeGreaterThanOrEqual(4);
  expect(screen.getByTestId("studio-publication")).toBeVisible();
  expect(inside("studio-top","studio-publication")).toBe(false);
  // …and back to the calm one.
  fireEvent.click(screen.getByTestId("studio-bar-style"));
  expect(screen.getByTestId("studio-top").dataset.bar).toBe("calm");
  expect(localStorage.getItem("studio.bar")).toBe("calm");
});

// One panel beside a rail of actions (docs/cms-editor-comfort-plan.ar.md ر2): what a new browser gets. The rail asks
// what the owner wants to do; the panel shows that and nothing else; picking something opens its settings there.
async function openOne(){
  localStorage.setItem("studio.panels","one");
  localStorage.removeItem("studio.add");
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[`/studio/${pageId}`]}><Routes><Route path="/studio/:id" element={<StudioPage/>}/></Routes></MemoryRouter></QueryClientProvider>);
  await waitFor(()=>expect(screen.getByTestId("studio-rail")).toBeTruthy());
  await waitFor(()=>expect(screen.getByTestId("studio-refresh-view")).toBeTruthy());
}
const act=(name:string)=>fireEvent.click(document.querySelector(`[data-testid="studio-act"][data-act="${name}"]`)!);
const panelAct=()=>screen.queryByTestId("studio-panel")?.getAttribute("data-act")??null;

test("one panel beside a rail of actions: each action shows its own, and the one open folds the panel when pressed again",async()=>{
  await openOne();
  // Six actions, the first open: adding. No tabs named after what the editor holds, no second column.
  expect([...document.querySelectorAll<HTMLElement>('[data-testid="studio-act"]')].map(b=>[b.dataset.act,b.getAttribute("aria-pressed")])).toEqual([["add","true"],["edit","false"],["sections","false"],["look","false"],["page","false"],["help","false"]]);
  expect(panelAct()).toBe("add");
  await waitFor(()=>expect(document.querySelector('[data-testid="studio-panel"] [data-testid="studio-add-item"]')).toBeTruthy());
  expect(screen.queryByRole("tablist",{name:"Side panel"})).toBeNull();
  expect(screen.queryByTestId("studio-info")).toBeNull();
  // The bar is shorter still: adding lives on the rail, and «⋯» had only what now has a place of its own.
  expect(screen.queryByTestId("studio-more-toggle")).toBeNull();

  // The page's sections: a row picked opens its settings in the same panel, with the way back.
  act("sections");
  expect(panelAct()).toBe("sections");
  expect(document.querySelector('[data-testid="studio-panel"] [data-testid="studio-add-item"]')).toBeNull();
  await waitFor(()=>expect(document.querySelector('[data-testid="studio-layer"][data-node="section"]')).toBeTruthy());
  pick("copy");
  await waitFor(()=>expect(panelAct()).toBe("edit"));
  expect(screen.getByTestId("studio-info").closest('[data-testid="studio-panel"]')).toBeTruthy();
  expect(screen.getByTestId("studio-info").dataset.dock).toBe("side");
  expect(document.querySelector('[data-testid="studio-layer"]')).toBeNull();
  expect(screen.getByTestId("studio-panel-back").dataset.to).toBe("sections");
  fireEvent.click(screen.getByTestId("studio-panel-back"));
  expect(panelAct()).toBe("sections");
  // …and the row picked already opens them again.
  pick("copy");
  await waitFor(()=>expect(panelAct()).toBe("edit"));

  // The store's look: the theme, the looks, the styles, one at a time.
  act("look");
  expect(panelAct()).toBe("look");
  expect([...document.querySelectorAll<HTMLElement>('[data-testid="studio-look-tab"]')].map(b=>b.dataset.tab)).toEqual(["theme","looks","styles"]);
  fireEvent.click(document.querySelector('[data-testid="studio-look-tab"][data-tab="theme"]')!);
  await waitFor(()=>expect(document.querySelector('[data-testid="studio-panel"] [data-testid="studio-theme-option"]')).toBeTruthy());
  // Picking something while the look is open keeps it open (its looks are tried on whatever is picked).
  expect(panelAct()).toBe("look");

  // The page: its own settings, the page picked.
  act("page");
  await waitFor(()=>expect(panelAct()).toBe("page"));
  expect(screen.getByTestId("studio-info").closest('[data-testid="studio-panel"]')).toBeTruthy();
  expect(document.querySelector('[data-testid="studio-panel"] [data-testid="studio-theme-option"]')).toBeNull();

  // Help: where things are, the shortcuts, the editor's own layout.
  act("help");
  expect(panelAct()).toBe("help");
  const help=screen.getByTestId("studio-help");
  for(const id of ["studio-shortcuts-open","studio-panels-style","studio-bar-style"]) expect([id,Boolean(help.querySelector(`[data-testid="${id}"]`))]).toEqual([id,true]);
  // Pressed again, the panel folds away and the page takes the room; any action opens it again.
  act("help");
  expect(screen.queryByTestId("studio-panel")).toBeNull();
  expect(document.querySelector('[data-testid="studio-act"][data-act="help"]')!.getAttribute("aria-pressed")).toBe("false");
  act("add");
  expect(panelAct()).toBe("add");
});

test("the two columns are a press away from the one panel and back, kept for this browser",async()=>{
  await openOne();
  act("help");
  fireEvent.click(within(screen.getByTestId("studio-help")).getByTestId("studio-panels-style"));
  expect(localStorage.getItem("studio.panels")).toBe("two");
  expect(screen.queryByTestId("studio-rail")).toBeNull();
  expect(screen.queryByTestId("studio-panel")).toBeNull();
  expect(screen.getByRole("tablist",{name:"Side panel"})).toBeTruthy();
  expect(screen.getByTestId("studio-info")).toBeTruthy();
  // Back, from the bar's «⋯» (which the two columns keep).
  more();
  fireEvent.click(within(screen.getByTestId("studio-more-menu")).getByTestId("studio-panels-style"));
  expect(localStorage.getItem("studio.panels")).toBe("one");
  expect(screen.getByTestId("studio-rail")).toBeTruthy();
  expect(screen.queryByRole("tablist",{name:"Side panel"})).toBeNull();
});

// «أساسي» (docs/cms-editor-comfort-plan.ar.md ر7): what a new account meets the first time, and «كل الخيارات» a press
// away, kept on the account.
test("a new account: the first-time card in the panel, the tools under the page behind «أكثر», «كل الخيارات» a press away and kept on the account",async()=>{
  const patches:unknown[]=[];
  const adapter=api.defaults.adapter!;
  api.defaults.adapter=async config=>{ if(String(config.url).includes("/account/profile")) patches.push(JSON.parse(String(config.data))); return (adapter as (c:typeof config)=>Promise<never>)(config); };
  for(const key of ["studio.panels","studio.add","studio.canvasTools","studio.welcomed"]) localStorage.removeItem(key);
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[`/studio/${pageId}`]}><Routes><Route path="/studio/:id" element={<StudioPage/>}/></Routes></MemoryRouter></QueryClientProvider>);
  await waitFor(()=>expect(screen.getByTestId("studio-rail")).toBeTruthy());
  await waitFor(()=>expect(screen.getByTestId("studio-more-tools-toggle")).toBeTruthy());

  // The panel asks what the owner wants to do today: five things, no Add panel yet.
  expect(within(screen.getByTestId("studio-panel-head")).getByRole("heading").textContent).toBe("What do you want to do today?");
  expect(screen.getAllByTestId("studio-welcome-task").map(b=>b.dataset.task)).toEqual(["words","section","look","order","publish"]);
  expect(screen.queryByTestId("studio-add-door")).toBeNull();

  // Under the page: one «أكثر», the tools behind it by name, in the owner's words.
  const strip=screen.getByTestId("studio-canvas-tools");
  expect(strip.dataset.tools).toBe("more");
  expect([...strip.querySelectorAll("button")].map(b=>b.dataset.testid)).toEqual(["studio-more-tools-toggle"]);
  expect(screen.queryByTestId("studio-refresh-view")).toBeNull();
  fireEvent.click(screen.getByTestId("studio-more-tools-toggle"));
  const menu=screen.getByTestId("studio-more-tools-menu");
  expect(within(menu).getByTestId("studio-canvas-mode-free").textContent).toBe("Move anywhere");
  expect(within(menu).getByTestId("studio-canvas-mode-flow").textContent).toBe("One after another");
  expect(within(menu).getByTestId("studio-deep-selection").textContent).toBe("Pick small parts");
  expect(within(menu).getByTestId("studio-pick-objects").textContent).toBe("What's under the mouse");
  for(const id of ["studio-drag-toggle","studio-motion-live","studio-refresh-view","studio-zoom"]) expect([id,Boolean(within(menu).queryByTestId(id))]).toEqual([id,true]);
  // What is on isn't as usual: it shows outside «أكثر».
  fireEvent.click(within(menu).getByTestId("studio-canvas-mode-flow"));
  await waitFor(()=>expect(within(screen.getByTestId("studio-canvas-tools")).getAllByTestId("studio-canvas-mode-flow")).toHaveLength(1));
  expect(screen.getByTestId("studio-canvas-mode-flow").closest('[data-testid="studio-more-tools-menu"]')).toBeNull();
  fireEvent.click(screen.getByTestId("studio-canvas-mode-free"));

  // «إضافة» over the card: the Add panel itself, and the card seen (on the account).
  act("add");
  await waitFor(()=>expect(screen.getAllByTestId("studio-add-door").length).toBeGreaterThan(5));
  expect(screen.queryByTestId("studio-welcome")).toBeNull();
  expect(panelAct()).toBe("add");
  expect(localStorage.getItem("studio.welcomed")).toBe("1");
  await waitFor(()=>expect(patches).toContainEqual({editor:{welcomed:true}}));

  // It comes back from the help, which says «أساسي» first in the editor's layout.
  act("help");
  const help=screen.getByTestId("studio-help");
  expect(within(help).getByTestId("studio-mode").dataset.mode).toBe("basic");
  expect(within(help).getByTestId("studio-mode-basic").getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(within(help).getByTestId("studio-welcome-open"));
  expect(screen.getAllByTestId("studio-welcome-task")).toHaveLength(5);

  // «كل الخيارات»: every button on top, the two columns, the long list; kept on the account and here.
  localStorage.setItem("studio.bar","calm");
  act("help");
  fireEvent.click(within(screen.getByTestId("studio-help")).getByTestId("studio-mode-full"));
  await waitFor(()=>expect(screen.getByTestId("studio-top").dataset.bar).toBe("classic"));
  expect(screen.queryByTestId("studio-rail")).toBeNull();
  expect(screen.getByRole("tablist",{name:"Side panel"})).toBeTruthy();
  expect(localStorage.getItem("studio.bar")).toBeNull();
  expect(localStorage.getItem("studio.mode")).toBe("full");
  expect(authStore.getState().admin?.editor?.mode).toBe("full");
  await waitFor(()=>expect(patches).toContainEqual({editor:{mode:"full"}}));
  // …and «أساسي» back from the bar itself.
  fireEvent.click(screen.getByTestId("studio-mode-back"));
  await waitFor(()=>expect(screen.getByTestId("studio-top").dataset.bar).toBe("calm"));
  expect(screen.getByTestId("studio-rail")).toBeTruthy();
  expect(screen.getByTestId("studio-canvas-tools").dataset.tools).toBe("more");
  await waitFor(()=>expect(patches).toContainEqual({editor:{mode:"basic"}}));
});

test("a phone: its bar at the bottom asks the rail's five, a new account's first sheet is the first-time card, and what is picked has its actions under the page",async()=>{
  for(const key of ["studio.panels","studio.add","studio.canvasTools","studio.welcomed"]) localStorage.removeItem(key);
  // A phone's screen (phone.ts PHONE_QUERY): narrower than a computer's side columns.
  vi.stubGlobal("matchMedia",(query:string)=>({matches:/max-width/.test(query),media:query,onchange:null,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){},dispatchEvent:()=>false}));
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[`/studio/${pageId}`]}><Routes><Route path="/studio/:id" element={<StudioPage/>}/></Routes></MemoryRouter></QueryClientProvider>);
  await waitFor(()=>expect(screen.getByTestId("studio-phone-bar")).toBeTruthy());
  const tabs=()=>[...document.querySelectorAll<HTMLElement>('[data-testid^="studio-phone-tab-"]')];
  expect(tabs().map(b=>[b.dataset.act,b.textContent])).toEqual([["add","＋Add"],["edit","✎Edit"],["sections","☰Sections"],["look","◐Store look"],["page","⚙Page"]]);
  const view=()=>screen.queryByTestId("studio-sheet")?.getAttribute("data-view")??null;
  const tab=(name:string)=>fireEvent.click(screen.getByTestId(`studio-phone-tab-${name}`));

  // The first time: its first sheet asks what the owner wants to do today.
  await waitFor(()=>expect(view()).toBe("add"));
  expect(screen.getByTestId("studio-sheet-title").textContent).toBe("What do you want to do today?");
  expect(screen.getAllByTestId("studio-welcome-task").map(b=>b.dataset.task)).toEqual(["words","section","look","order","publish"]);
  expect(screen.getByTestId("studio-welcome").textContent).toContain("It comes back from «⋯» at the top.");
  // «إضافة» pressed over it: the Add panel itself, the card seen.
  tab("add");
  expect(screen.queryByTestId("studio-welcome")).toBeNull();
  expect(view()).toBe("add");
  expect(localStorage.getItem("studio.welcomed")).toBe("1");

  // «تعديل» with nothing picked: how to pick, and the page's settings a press away.
  tab("edit");
  expect(view()).toBe("edit");
  expect(screen.getByTestId("studio-sheet-nothing")).toBeTruthy();
  // «الأقسام»: a row picked; the sheet gets out of the way and the bar under the page has its actions.
  tab("sections");
  expect(view()).toBe("sections");
  pick("copy");
  expect(view()).toBeNull();
  const bar=screen.getByTestId("studio-elbar");
  expect(bar.dataset.place).toBe("dock");
  expect(screen.getByTestId("studio-phone-bar").contains(bar)).toBe(true);
  expect([...bar.querySelectorAll<HTMLElement>("button")].map(b=>b.dataset.testid)).toEqual(expect.arrayContaining(["studio-elbar-write","studio-elbar-colour","studio-elbar-copy","studio-elbar-delete","studio-elbar-settings"]));
  // Its «⋯»: all its settings, in the edit sheet.
  fireEvent.click(screen.getByTestId("studio-elbar-settings"));
  expect(view()).toBe("edit");
  expect(screen.queryByTestId("studio-sheet-nothing")).toBeNull();
  // «الصفحة»: the page itself picked, its own settings (no actions of an element under the page).
  tab("page");
  expect(view()).toBe("page");
  expect(screen.queryByTestId("studio-elbar")).toBeNull();
  // «شكل المتجر»: the theme, the looks and the styles, as the rail's.
  tab("look");
  expect(view()).toBe("look");
  expect(screen.getAllByTestId("studio-look-tab").map(b=>b.dataset.tab)).toEqual(["theme","looks","styles"]);
  // ⋯ at the top: the help (the search, the first-time card, «أساسي» or «كل الخيارات») before the tools.
  fireEvent.click(screen.getByTestId("studio-more-toggle"));
  const help=screen.getByTestId("studio-phone-help");
  expect(within(help).getByTestId("studio-cmd-open")).toBeTruthy();
  expect(screen.getByTestId("studio-mode").dataset.mode).toBe("basic");
  fireEvent.click(within(help).getByTestId("studio-welcome-open"));
  expect(view()).toBe("add");
  expect(screen.getAllByTestId("studio-welcome-task")).toHaveLength(5);
  // «بعدين»: the card and its sheet put away, the page back in sight.
  fireEvent.click(screen.getByTestId("studio-welcome-close"));
  expect(view()).toBeNull();
});
