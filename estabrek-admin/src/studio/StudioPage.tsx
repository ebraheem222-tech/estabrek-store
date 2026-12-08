/**
 * The new editor (track B): the real shop inside a frame the size of a device, a
 * see-through layer on top that picks elements with the geometry engine
 * (studio/geometry.ts), a layers list, and what's selected.
 *
 * Phase 2 edits the current design through a draft (backend lib/pageDraft.ts):
 * words in place (double click), pictures and clips, sections moved, hidden or
 * deleted, the rose scenes placed or hidden, each section's colours and motion,
 * the store's theme, undo/redo, then publish.
 *
 * Phase 3 (started with columns): new sections with columns in them, each cell a
 * small container of its own; elements added from a list (or dragged into a cell),
 * moved by dragging on the page or in the layers, their settings and look per
 * screen, and the line between two cells dragged to change their widths. Each element's
 * look (turns, size, see-through, colour layer, shadow, a free place over its
 * container — dragged on the page too) and its motion (GSAP in the shop: coming in,
 * scroll, loops, pointer, animated layers), previewed in the frame as sliders move.
 *
 * Phase 9 drags as plane geometry (space.ts, dragPlan.ts): a freely placed element moves
 * live in the frame, snaps (edges, middles, equal gaps, a grid), stops at, pushes or is
 * pulled flush to what it meets (turned and cut shapes too), stays inside its holder, or
 * goes into another place with its coordinates turned into that place's; elements in the
 * flow find their place by rows (a wrapping grid too), several at once; Shift keeps a
 * line, Ctrl lets go of snapping, Alt leaves a copy, Esc gives up.
 *
 * Phase 10 adds the Looks tab (LooksPanel, studio/looks): about 1,300 ready looks for what's
 * selected (buttons, cards, backgrounds with moving meshes, picture frames, type, word effects,
 * shadows, hovers, ways of coming in, section edges), shown in the frame as the pointer rests.
 *
 * The shop's frame (studio-frame) opens the page's draft with a 30-minute ticket
 * and its bridge reports where every element is (pageTree/StudioBridge in the shop).
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useShopOrigin } from "../hooks/useShopOrigin";
import type { PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as PagesAPI from "../api/pages.api";
import { getApiErrorMessage } from "../api/http";
import { ROSE_ID, currentStoreTheme, currentStoreThemeId, loadStoreThemes, ownsRose, saveStoreTheme, wearsRose, withOwnedTheme } from "./storeThemes";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { PagePublishDialog } from "./PagePublishDialog";
import { PagePublicationStatus } from "./PagePublicationStatus";
import { CommercePanel, COMMERCE_TYPES } from "./CommercePanel";
import { VisualControlsPanel } from "./VisualControlsPanel";
import { candidateStack, clickPick, PointSelection, sameBox } from "./selectionPicking";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { TokensContext, useDesignTokens, withGroup } from "./designTokens";
import { coloursToAdd } from "./variableMaths";
import { PictureColoursCard, type PictureLook } from "./PictureColours";
import { PictureFxPanel } from "./PictureFxPanel";
import { Photo3dPanel } from "./Photo3dPanel";
import { PopOutPanel } from "./PopOutPanel";
import { AiWordsCard, plainWords, type AiWordsKind } from "./AiWordsCard";
import { pageWords, pagesAiStatus, pictureAlt } from "../api/ai.api";
import { backdropOf, type PictureColour, type PicturePoint, type PictureRoles } from "../../../shared/pictureSense";
import { VariablesPanel } from "./VariablesPanel";
import { say } from "./say";
import { partDragOffset } from "./partDrag";
import { contentBinding, replaceContent, bindingLink } from "./partContent";
import { PartSizeFields } from "./PartSizeFields";
import { PartKindCard } from "./PartKindCard";
import { toast } from "../lib/toast";
import { History, fieldValue, getPath, looksOf, ownValue, parsePath, undoOf } from "./draft";
import { PreviewRefresh, PreviewRefreshCancelled } from "./previewRefresh";
import { sendDraftBatches, travelDraftHistory, type HistoryDirection } from "./draftBatches";
import { MotionProfileFields } from "./MotionProfileFields";
import { pageMotionOps, type MotionProfile } from "./motionProfiles";
import { Field, MediaSlot, PartInfo, SceneSettings, SectionActions, SectionSettings, ThemePanel, WordsPanel } from "./StudioPanels";
import { ButtonStylePanel, MediaStylePanel, ShowOnPanel, TextStylePanel } from "./StylePanels";
import { EdgesPanel, ParticlesPanel, PatternPanel } from "./ShapePanels";
import { CoverPanel, PaintPanel } from "./CoverPanel";
import { CursorTextPanel, PageCursorPanel } from "./CursorPanel";
import { ElementLooksPanel, PageSwitcherPanel, switcherOp, type PageSwitcherSpec } from "./SwitcherPanel";
import { canCover } from "./coverPin";
import { ScenePanel } from "./ScenePanel";
import { ScrollEffectsPanel } from "./ScrollEffectsPanel";
import { CuePanel, ScrollScenePanel } from "./ScrollScenePanel";
import { KeyframesPanel, OverflowPanel } from "./KeyframesPanel";
import { TriggersPanel } from "./TriggersPanel";
import { DeckPanel } from "./DeckPanel";
import { Model3dPanel } from "./Model3dPanel";
import { ContentBlocksPanel, PopupPanel } from "./ContentBlocksPanel";
import { BLOCK_KINDS } from "./blockDefaults";
import { ChartPanel, ClockPanel, InstrumentPanel, StickyPanel } from "./CreativePanels";
import { AddMenu, CellPanel, ColumnsPanel, EDITABLE, ElementPanel, NodeActions, SectionPanel, SplitPicker } from "./StudioTreePanels";
import { LibraryPartPanel, LibraryPiecePanel } from "./LibraryPanel";
import { LibraryBrowser } from "./LibraryBrowser";
import { DynamicThemeDialog, type DynamicWhere } from "./DynamicThemeDialog";
import { buildDynamicTheme, type DynamicTheme } from "./templates/dynamic";
import { ShaderPanel } from "./ShaderPanel";
import { GlScenePanel } from "./GlScenePanel";
import { GameStagePanel } from "./GameStagePanel";
import { TrailPanel } from "./TrailPanel";
import { SpacePanel } from "./SpacePanel";
import { LIB_ITEMS, LIB_KIND_NAME, libCardParts, libName, withLibWord } from "./library";
import { ADDABLE, canHold, copyOf, dragLine, idMaker, isFree, newSection, reduceWidths, styleOp, twelfths } from "./columns";
import { NEEDS, insertOps, makeNode, pageItemOf, type AddKind, type InsertCtx, type Spot, type Where } from "./insert";
import { AddPanel } from "./AddPanel";
import { addCatalog } from "./addGroups";
import { addStylePref, doorOf, noteAdd, saveAddStyle, type AddStyle } from "./addDoors";
import { CommandBar } from "./CommandBar";
import { modKey, whereOf, type Command } from "./commands";
import { settingWhere, settingsIn, showSetting, type FoundSetting } from "./commandSettings";
import { MediaLibraryModal } from "../components/media/MediaLibraryModal";
import { VideoPickerModal } from "../components/media/VideoPickerModal";
import { LookPanel, MotionPanel, VideoOverlayPanel } from "./LookPanels";
import { BoxPanel, FiltersPanel, PadPanel, StatePresets, StatesBar, TransitionPanel, TypeMorePanel, boxSkip, useTreeFonts } from "./TypePanels";
import { SiteStyleHead, SiteStylesList, StylePickPanel, useSiteStyles } from "./SiteStylesPanel";
import { BlockLinkPanel, MyBlocks, SaveBlockPanel } from "./BlocksPanel";
import { ComponentDocPanel, ComponentInstancePanel, detached, MakeComponentPanel, newInstance, placeOnly, useComponents } from "./ComponentsPanel";
import { BindPanel, bindContext, CollectionListPanel, inLiveList, useCollections } from "./CollectionsStudio";
import { newCollectionList } from "../features/collections/collectionForms";
import { TemplatesGallery, type UseWhere } from "./TemplatesGallery";
import { ConvertAllPanel, ConvertPanel } from "./ConvertPanel";
import { PageSettingsPanel } from "./PageSettingsPanel";
import { convertSection, type OldSection, type RoseRole } from "./convert";
import { identityOf, storeNameOf } from "../lib/storeIdentity";
import { ROSE_COLOURS, coloursOf } from "./templates/colours";
import { isFamily } from "./templates/words";
import { storeKitOf, templateKitOf } from "./packs";
import { StoreKitContext } from "./storeKit";
import { listProducts } from "../api/catalog.api";
import { styleNode, styleOf, withOps } from "./siteStyles";
import { useAuth } from "../hooks/useAuth";
import { stateOps, stateView, type StateChoice } from "./states";
import { SvgPanel } from "./SvgPanel";
import { canFocus, focusGroup, focusParts, focusTitle, focusTrail, type FocusPart } from "./focus/focusKinds";
import { focusView, sameView, viewAt, type View } from "./focus/focusView";
import { FocusBar, FocusMask, FocusParts, type Crumb } from "./focus/FocusChrome";
import { MorphSettings, SvgPartPanel, type Morph } from "./focus/SvgPartPanel";
import { PathHandles, compose } from "./focus/PathHandles";
import { SparklePanel } from "./focus/SparklePanel";
import { SparkleHandles } from "./focus/SparkleHandles";
import { ImageEditPanel } from "./focus/ImageEditPanel";
import { elementTools, type ElementTool } from "./elementTools";
import { ElementToolsCard, ToolsGuide } from "./ElementToolsCard";
import { sceneFromVideo } from "./scrollScene";
import { VideoEditor } from "./focus/VideoEditor";
import { ModelPartPanel, ModelSpotsPanel, ModelViewsPanel, type ModelPartInfo, type Spot3d } from "./focus/ModelPanels";
import { CurvePanel, SlidePanel } from "./focus/KindPanels";
import { PageBudget, PerfPanel, type Sample } from "./focus/PerfPanel";
import { WhenPanel } from "./WhenPanel";
import { SettingMarks } from "./SettingMarks";
import { SlowdownAlert, SpeedCheck, keepLab, type Lab } from "./focus/SpeedCheck";
import { lightenAll } from "./focus/perfCost";
import * as SpeedAPI from "../api/speed.api";
import { BodyPanel, WORLD_HOSTS, WorldPanel, worldOfNode, worldOnOps, type BakedKeys } from "./PhysicsPanels";
import { CodePanel, FormPanel } from "./FormPanels";
import { GROUP_ICON, InspectorGroup, InspectorJump, type InspectorGroupId } from "./InspectorNav";
import { InspectorFold, type InspectorFoldState } from "./inspectorFold";
import { BasicsCard } from "./BasicsCard";
import { groupLine, opensOn, screenOf, skipped, type BasicId } from "./basics";
import { ElementBar, StorePages } from "./ElementBar";
import { barActs, barColours, linkOf, nextSize, type BarAct } from "./elementActs";
import { FIT_LEAST, PHONE_QUERY, PHONE_TABS, SHEET_ICON, SHEET_WORD, phoneFrame, phoneSheetTop, pinchStep, type SheetView } from "./phone";
import { besidePlace, dockPref, frameFor, saveDock, saveSections, sectionsPref, sideOf } from "./beside";
import { wheelOver } from "./canvasWheel";
import { ContentPanel } from "./MediaPanels";
import { BesideStrips } from "./BesideStrips";
import { makeVideo } from "../api/videos.api";
import { editImage } from "../api/uploads.api";
import type { Sparkle } from "../../../shared/sparkle";
import { withArtAttrs } from "./focus/focusKinds";
import type { Matrix } from "./focus/pathData";
import { SectionObjectsPanel } from "./SectionObjectsPanel";
import { Product360Panel } from "./Product360Panel";
import { motionOp, placeFor, placedOn, previewOf, shownLook, togglePreset, type Motion } from "./look";
import { ContextMenu, MultiPanel, type MenuItem, type MultiActions } from "./MultiPanel";
import { Guides, SelectionHandles } from "./CanvasHandles";
import { gapsBetween, nudgeOf, type Gap, type Guide, type ResizeChange, distancesAround } from "./handles";
import { pickCanvasContainer } from "./canvasContainers";
import { BOUND_TAG, partBounds } from "./canvasBounds";
import { ContrastNote, type InkReading } from "./ContrastNote";
import { effectiveLook, flowAnchorOf, placementBox, placementPatch, readCanvasMode, readScaleContents, resizePatch, saveCanvasMode, saveScaleContents, scaleContentsLimits, scaleContentsPatch, transferPatch, type CanvasMode } from "./canvasManipulation";
import { canvasPlane,effectiveConstraints,movementOf,validResponsiveConstraints,planeMoveLocalPatch,planeNudgePatch,planeResizePatch } from "./engineGeometry";
import { constrainSize,spaceBoxes,type SizeConstraints } from "./layoutConstraints";
import { LayoutConstraintsPanel } from "./LayoutConstraintsPanel";
import { startPlaneDrag,stepPlaneDrag,type PlaneDrag } from "./planeDrag";
import { boundsOfQuad,inverse3,multiply3,planeQuad,project3,resizePlane,type Plane } from "../../../shared/geometry/plane";
import { DragSettings } from "./DragSettings";
import { BarMenu, MenuRowText, MenuTitle } from "./calmBar";
import { MENU_ROW, barPref, canvasToolsPref, elementBarPref, panelsPref, saveBar, saveCanvasTools, saveElementBar, savePanels, type Act, type BarStyle, type CanvasTools, type PanelsStyle } from "./barPrefs";
import { chooseEditorMode, editorMode, markWelcomed, welcomed, type EditorMode } from "./editorMode";
import { GuideTour, WelcomeCard, type TaskKey } from "./Welcome";
import { ActHead, ActRail } from "./ActRail";

/** How things move on the page, in the owner's words (plan ر7; «تحريك حر» and «ترتيب» before). */
const MOVE_NAMES = {
  free: () => say("حرّك وين ما بدك|Move anywhere|הזזה לכל מקום"),
  flow: () => say("ورا بعض|One after another|אחד אחרי השני"),
};
/** A click picks the small parts («تحديد داخلي» before); a list of what is under the mouse («اختيار عنصر» before). */
const DEEP_NAME = () => say("اختيار الأجزاء الصغيرة|Pick small parts|בחירת חלקים קטנים");
const PICK_NAME = () => say("شو في تحت الماوس|What's under the mouse|מה יש מתחת לעכבר");
/** No place on the canvas (a phone's bar of actions sits on its own bar under the page). */
const NO_BOX = { x: 0, y: 0, w: 0, h: 0 };
import { LooksPanel } from "./LooksPanel";
import { lookOps, withLook, type Ready } from "./looks";
import { decorArt } from "./decor";
import { EDGE_FASTEST, around, boxMovable, edgeScroll, moveAllOps, planeTroubleOf, readDragPrefs, saveDragPrefs, shiftFreeDrag, startFreeDrag, heldAxis, stepFreeDrag, type DragPrefs, type FreeDrag } from "./dragPlan";
import { bodyOf, boxBody, lockAxis, slotAt, turnedOf, type Body } from "./space";
import { alignOps, boxOf, clipboardLook, clipboardNodes, copyLook, copyNodes, distributeOps, groupOps, inBox, inTreeOrder, lockedOf, pasteLookOps, pasteOps, saveLocked, ungroupOps, withInside } from "./selection";
import { useSettings } from "../hooks/useSettings";
import { adminLang, isRtl, type Lang } from "../lib/lang";
import { languagesOf } from "../lib/storeLanguages";
import { tr } from "../lib/words";
import { DIRECTIONS, HoverFilter, SpatialGrid, pickAt, queenStep, toScreen, visiblePart, zoomAround, type Box, type Pt, type Shape, TINY_SEEN, outlineIsBox } from "./geometry";
import { fieldLabel, indexTree, isRelated, nodeName, nodeTitle, partLabel, pathTo, shapesOf, tagLabel, typeLabel, type BridgeLayout, type Extra } from "./treeIndex";

const SOURCE = "estabrek-studio";
/** How long the canvas stays still after a press before it comes closer to what was picked: longer than the gap
 *  between the two clicks of a double click, so the second one lands where the first did. */
const PICK_REST = 300;
const DEVICES = {
  wide: { w: 1440, h: 900, label: () => tr("كمبيوتر 1440", "Computer 1440") },
  desktop: { w: 1280, h: 800, label: () => tr("كمبيوتر 1280", "Computer 1280") },
  tablet: { w: 820, h: 1180, label: () => tr("تابلت", "Tablet") },
  phone: { w: 390, h: 844, label: () => tr("موبايل", "Phone") },
} as const;
type Device = keyof typeof DEVICES;
const LANG_NAME: Record<Lang, string> = { ar: "العربية", en: "English", he: "עברית" };
const BLOCK_LABEL: Record<string, () => string> = {
  seasons: () => tr("المواسم", "Seasons"),
  stories: () => tr("قصص الكولكشن", "Collection stories"),
  instagram: () => tr("إنستغرام", "Instagram"),
  fabric: () => tr("دراسة القماش", "Fabric study"),
  particles: () => tr("الجزيئات", "Particles"),
  world: () => tr("عالم المتجر", "The store's world"),
  rooms: () => tr("غرف القطع", "The rooms"),
};
/** The opening's switch that shows each rose scene. */
const BLOCK_FLAG: Record<string, string> = { seasons: "roseSeasonsEnabled", stories: "roseStoriesEnabled", instagram: "roseInstagramEnabled", fabric: "rose3dEnabled", particles: "roseParticlesEnabled", world: "roseWorldEnabled", rooms: "roseRoomsEnabled" };
/** Scenes that show only once switched on (the rest show unless switched off). */
const BLOCK_OFF_BY_DEFAULT = new Set(["rooms"]);
const blockShown = (data: Record<string, unknown> | undefined, block: string) =>
  BLOCK_OFF_BY_DEFAULT.has(block) ? data?.[BLOCK_FLAG[block]] === true : data?.[BLOCK_FLAG[block]] !== false;
/** Scenes that keep their own place (the fabric study follows the first products). */
const FIXED_BLOCKS = new Set(["fabric"]);
/** Boxes that can carry a pattern over their background. */
const PATTERNED = new Set(["section", "cell", "columns", "grid", "stack"]);
/** Tree elements whose words are written on the page itself (with a formatting bar). */
const WRITABLE = new Set(["heading", "text", "button"]);
/** Formatted words: a known tag that closes (the shop's pageTree/rich.ts). */
const RICH_TAG = /\[(b|i|u|mark|color=[^\]\s]+|link=[^\]\s]+)\][\s\S]*?\[\/(b|i|u|mark|color|link)\]/;
/** Elements whose words get the text panels in a state (a button and an icon get their colour there too). */
const WORDY_TYPES = new Set(["heading", "text"]);
const statusOf = (e: unknown) => (e as { response?: { status?: number } })?.response?.status;
/** What a marked piece is drawn as, for its look (the rest are boxes). */
const PART_KIND: Record<string, PagesAPI.LookKind> = {
  "card-image": "image", tile: "image", film: "video",
  "card-name": "text", "card-price": "text", "card-category": "text", category: "text", "closing-text": "text", cue: "text",
  handle: "button", "card-add": "button",
};
/** A field that names its language at its end (a scene's word: roseScenes.seasons.winter.title.en). */
const wordLang = (path: string) => /\.(ar|en|he)$/.test(path);
/**
 * Where a dragged element would land: the place, its index there, and the line to draw;
 * or (from the Add panel) beside a page item, or over a section or scene at a spot of it.
 */
/** A press on the canvas: what it grabbed (and the others selected with it), where they started, a free drag's state. */
type PlaneItem={id:string;frame:Plane;look:Record<string,unknown>;parentId:string;free:boolean};
/** The page's own plane: a part whose holder couldn't be measured moves by the pointer's steps. */
const FLAT_PLANE: Plane = { matrix: [1, 0, 0, 0, 1, 0, 0, 0, 1], w: 1, h: 1 };
type PartMove = { vars: Record<string, string | number>; inlineBox?: boolean; target: string; kind: PagesAPI.LookKind; parent: Plane; start: Pt; screen: PagesAPI.TreeScreen; style: Record<string, unknown> };
type Down = { scroll?: Pt; panAt?: Pt; at?: Pt; keys?: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }; edge?: Pt; partMove?: PartMove; before?: string | null; pointerId: number; p: Pt; pan: Pt; panning: boolean; touch: boolean; moved: boolean; y: number; grab: string | null; group: string[]; starts: Map<string, Box>; free?: FreeDrag; shown?: Pt; into?: { id: string; box: Box } | null; analytic?:{drag:PlaneDrag;holder:Plane;items:PlaneItem[];peers:PlaneItem[];movement:"horizontal"|"vertical"|"both"|"free";ops?:PagesAPI.PageDraftOp[]} };
/** What a freely placed element can be dragged into. */
type Drop = { parentId: string; index: number; line: Box; box: Box; page?: { anchor: string; where: Where }; over?: { anchor: string; spot: Spot } };

export default function StudioPage() {
  const { id = "" } = useParams();
  // ?v= opens the document afresh (a whole theme was just put into this page's draft, from the gallery).
  const v = new URLSearchParams(useLocation().search).get("v") ?? "";
  return <StudioDocument key={`${id}:${v}`} />;
}

/** A document owns its preview ticket, history and pending editor gestures. */
function StudioDocument() {
  const { id = "" } = useParams();
  // The page a saved block was opened from (its "edit the block").
  const fromPage = new URLSearchParams(window.location.search).get("from");
  const qc = useQueryClient();
  const navigate = useNavigate();
  const treeQ = useQuery({ queryKey: ["pages", id, "tree"], queryFn: () => PagesAPI.getPageTree(id), enabled: Boolean(id) });
  const pageQ = useQuery({ queryKey: ["pages", id], queryFn: () => PagesAPI.getPage(id), enabled: Boolean(id) });
  const draftQ = useQuery({ queryKey: ["pages", id, "draft"], queryFn: () => PagesAPI.getPageDraft(id), enabled: Boolean(id) });
  const settings = useSettings();
  const langs = languagesOf(settings.data?.header);

  // On a phone the phone size reads best; elsewhere a computer.
  // The frame the editor opens on: the screen's own kind (a phone held sideways is still a phone).
  const [device, setDevice] = useState<Device>(() => {
    if (typeof window === "undefined") return "desktop";
    if (window.innerWidth < 768) return "phone";
    if (typeof window.matchMedia === "function" && window.matchMedia(PHONE_QUERY).matches === true) return window.innerWidth < 1024 && window.innerHeight > 520 ? "tablet" : "phone";
    return "desktop";
  });
  const [lang, setLang] = useState<Lang | null>(null);
  const shopLang: Lang = lang ?? (langs.enabled.includes(adminLang()) ? adminLang() : langs.default);
  // The fonts library (a look switcher's look can give its headings one of them).
  const treeFonts = useTreeFonts();
  const [ticket, setTicket] = useState<{ token: string; expiresAt: string } | null>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [layout, setLayout] = useState<BridgeLayout | null>(null);
  const [silent, setSilent] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Pt>({ x: 24, y: 24 });
  const [canvas, setCanvas] = useState({ w: 0, h: 0 });
  // The inspector beside what's selected (beside.ts) or docked at the side; one section of settings at a time or
  // all of them; the section open, the sections the selection has, and whether the floating panel is open.
  const [dock, setDock] = useState<"beside" | "side">(() => dockPref(panelsPref() === "one" ? "side" : "beside"));
  const [sections, setSections] = useState<boolean>(sectionsPref);
  const [inspGroup, setInspGroup] = useState<InspectorGroupId>("content");
  const [inspGroups, setInspGroups] = useState<InspectorGroupId[]>([]);
  const [fold, setFold] = useState<{ for: string | null; open: InspectorGroupId | null }>({ for: null, open: null });
  const [inspOpen, setInspOpen] = useState(true);
  // With nothing selected the floating panel stays off the page (it would cover its corner) until asked for.
  const [idleOpen, setIdleOpen] = useState(false);
  const [wide, setWide] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(min-width: 1024px)").matches === true);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const m = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(m.matches === true);
    m.addEventListener?.("change", on);
    return () => m.removeEventListener?.("change", on);
  }, []);
  const beside = dock === "beside" && wide;
  // A phone (phone.ts): one bar on top, one at the bottom, and a sheet that shows one job at a time.
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(PHONE_QUERY).matches === true);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const m = window.matchMedia(PHONE_QUERY);
    const on = () => setPhone(m.matches === true);
    m.addEventListener?.("change", on);
    return () => m.removeEventListener?.("change", on);
  }, []);
  // The last press on the canvas: a drag, or a pick (a newly selected element is brought into view only after a pick).
  const lastPress = useRef<{ moved: boolean; at: number; p: Pt | null }>({ moved: false, at: 0, p: null });
  // The view to go back to when nothing is selected any more.
  const homeView = useRef<View | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  // Other elements selected with it (Shift+click, a box dragged on the page): the tree's own elements only.
  const [more, setMore] = useState<string[]>([]);
  const [marquee, setMarquee] = useState<{ a: Pt; b: Pt } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; candidates?: string[] } | null>(null);
  const [deepSelection, setDeepSelection] = useState(() => { try { return localStorage.getItem("studio.deepSelection") !== "off"; } catch { return true; } });
  const pointSelection = useRef(new PointSelection());
  useEffect(() => () => pointSelection.current.cancel(), [id]);
  // Locked in the layers (kept in this browser for the page): clicks on the page go through them.
  const [locked, setLocked] = useState<Set<string>>(() => lockedOf(id));
  const [layerFind, setLayerFind] = useState("");
  // Lines a dragged element snaps to; Alt held shows the distances to what's under the pointer.
  const [guides, setGuides] = useState<Guide[]>([]);
  const [altHeld, setAltHeld] = useState(false);
  /** The list of shortcuts ("?"). */
  const [keysOpen, setKeysOpen] = useState(false);
  const [fixedGap,setFixedGap]=useState(24);
  // Alt+arrow nudges add up (shown in the frame at once) and are saved together a moment after the last one.
  const nudging = useRef<{dx:number;dy:number;timer:number;planes?:Array<PlaneItem&{holder:Plane;movement:"horizontal"|"vertical"|"both"|"free"}>}>({ dx: 0, dy: 0, timer: 0 });
  // Which look the style panels change: the element's own, or its look with the mouse over it, focused or pressed.
  const [styleState, setStyleState] = useState<StateChoice>("normal");
  const [panMode, setPanMode] = useState(false);
  /** What the shop says of the selected element's words (their colour over their ground), for its contrast note. */
  const [ink, setInk] = useState<{ nodeId: string; ink: InkReading | null } | null>(null);
  /** When Space last spoke (a held key repeats): pan mode is believed only while it does. */
  const spaceAt = useRef(0);
  const [sheet, setSheet] = useState(false); // phones: the layers list as a sheet
  // A phone's sheet: which job it shows, and whether it is pulled up to nearly the whole screen.
  const [sheetView, setSheetView] = useState<SheetView>("sections");
  const [sheetTall, setSheetTall] = useState(false);
  const [busy, setBusy] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const liveView = useRef(false);
  // Words being written in the frame: a field of an old section or scene, or a tree element's words.
  const [editing, setEditing] = useState<{ sectionId: string; path: string } | { nodeId: string } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  // The top bar: calm (one row, the rest under a name) or as it was; which of its menus is open; whether the
  // page's publication has something that needs a look (said on the bar while its menu is closed).
  const [barStyle, setBarStyle] = useState<BarStyle>(barPref);
  const [barMenu, setBarMenu] = useState<string | null>(null);
  const [pubAttention, setPubAttention] = useState(false);
  // The editor's one search, «شو بدك تعمل؟» (CommandBar.tsx, plan ر5): open or not, words it hands the settings'
  // own search, and the store's pages (asked for once it opens).
  const [cmdOpen, setCmdOpen] = useState(false);
  // The result the search has marked (its id): a thing on the page is outlined there before it is picked.
  const [cmdMark, setCmdMark] = useState<string | null>(null);
  const [inspAsk, setInspAsk] = useState<{ q: string; n: number }>({ q: "", n: 0 });
  const pagesQ = useQuery({ queryKey: ["pages"], queryFn: PagesAPI.listPages, enabled: cmdOpen });
  // The small bar on the picked element (ElementBar.tsx, plan ر6): shown unless the owner hid it (this browser's).
  const [elbarOn, setElbarOn] = useState(elementBarPref);
  // Put away (✕) for the element picked: back once another is picked.
  const [barGone, setBarGone] = useState<string | null>(null);
  const [barPick, setBarPick] = useState(selected);
  if (barPick !== selected) {
    setBarPick(selected);
    if (barGone) setBarGone(null);
  }
  // The editor's side (ActRail.tsx): one panel beside a rail of actions, or the two columns it had. What the panel
  // shows, whether it is folded away, the look action's own tab, and what it showed before something was picked.
  const [panels, setPanels] = useState<PanelsStyle>(panelsPref);
  // «أساسي» or «كل الخيارات» (editorMode.ts, plan ر7), and the tools under the page out or behind «أكثر».
  const [mode, setMode] = useState<EditorMode>(editorMode);
  const [canvasTools, setCanvasToolsNow] = useState<CanvasTools>(canvasToolsPref);
  // The first-time card («شو بدك تعمل اليوم؟», Welcome.tsx) until it is seen, and one of its tours going on.
  const [welcome, setWelcome] = useState(() => !welcomed());
  const [tour, setTour] = useState<TaskKey | null>(null);
  // Something picked on the page: the owner is at work, and the card has done its part.
  useEffect(() => {
    if (!selected || !welcome) return;
    setWelcome(false);
    void markWelcomed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);
  // The Add panel behind doors (a few things first) or as the long list it was: this browser's, in either layout.
  const [addStyle, setAddStyle] = useState<AddStyle>(addStylePref);
  const addDoors = addStyle === "doors";
  const [act, setAct] = useState<Act>("add");
  const [panelOpen, setPanelOpen] = useState(true);
  const [lookTab, setLookTab] = useState<"theme" | "looks" | "styles">("looks");
  const [actBefore, setActBefore] = useState<Act>("add");
  const actBack = useRef<Act>("add");
  const onePanel = panels === "one" && !phone;
  /** The first-time card shows in the one panel, in place of the Add panel; on a phone in its Add sheet (ر8). */
  const welcomeShown = welcome && (onePanel || phone);
  const [themePreview, setThemePreview] = useState<string | null>(null);
  const [themeMode, setThemeMode] = useState<"light" | "dark" | null | undefined>(undefined);
  const [themeSaving, setThemeSaving] = useState(false);
  const [commerceIssues, setCommerceIssues] = useState<Array<{ code: string; nodeType: string }>>([]);
  const [asking, setAsking] = useState<null | { kind: "delete"; nodeId: string; name: string; tree?: boolean } | { kind: "deleteMany"; ids: string[] } | { kind: "publish"; force: boolean; options?: PagesAPI.PublishPageOptions } | { kind: "discard" } | { kind: "theme" } | { kind: "deleteBlock"; block: PagesAPI.BlockInfo }>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const [resize, setResize] = useState<{ colsId: string; i: number; start: number[]; w12: number[] } | null>(null);
  const adding = useRef<AddKind | null>(null);
  // The left column: the Add panel or the layers; where a click on the Add panel adds.
  const [leftTab, setLeftTab] = useState<"add" | "layers" | "styles" | "looks">("add");
  /**
   * A phone's sheet opens on one job: the computer's rail's five (plan ر8), the store's look on one of its tabs. The
   * side tabs follow it: what the inspector shows depends on them (the styles' panels on their own tab).
   */
  const openSheet = (view: SheetView, tab?: "theme" | "looks" | "styles") => {
    const look = tab ?? lookTab;
    if (tab) setLookTab(tab);
    setLeftTab(view === "add" ? "add" : view === "look" && look !== "theme" ? look : "layers");
    setSheetView(view);
    setSheet(true);
    // What is selected stays in sight above the sheet: when the sheet would cover it, the page scrolls it up,
    // to a little under the middle of what the sheet leaves (clear of a header the shop keeps at its top).
    const box = (view === "edit" || view === "look") && selected && layout ? shapeOf(selected)?.box : null;
    if (box) {
      const free = phoneSheetTop(window.innerHeight) - (canvasRef.current?.getBoundingClientRect().top ?? 0);
      const dy = (box.y - frameBox.y - Math.min(120, free * 0.45)) / zoom;
      if (box.y + Math.min(box.h, 96) > free && dy > 1) send({ type: "scrollBy", dx: 0, dy });
    }
  };
  // The ready look last put on the selected element from the Looks tab (marked there).
  const [lastLook, setLastLook] = useState<{ node: string; id: string } | null>(null);
  // The shared style open in the styles tab (its panels show beside the page instead of an element's).
  const [siteSel, setSiteSel] = useState<string | null>(null);
  const canPublish = useAuth().hasPermission("pages:publish");
  useEffect(() => setStyleState("normal"), [selected, siteSel]);
  // Picking an element on the page leaves the style that was open.
  useEffect(() => setSiteSel(null), [selected]);
  const [addWhere, setAddWhere] = useState<Where>("after");
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [dynamicOpen, setDynamicOpen] = useState(false);
  /** A picture or clip being chosen for something about to be added. */
  const [asked, setAsked] = useState<{ media: "image" | "video"; then: (url: string) => void } | null>(null);
  const [askedUrl, setAskedUrl] = useState("");
  // Motion in the frame: everything plays while "live"; after a motion change that element plays once.
  const [motionLive, setMotionLive] = useState(false);
  const [pageMotion, setPageMotion] = useState<MotionProfile>({});
  const liveRef = useRef(false);
  liveRef.current = motionLive;
  const playNext = useRef<string | null>(null);
  // `offset`: moved by its own offset in its holder's rows (page px from its place there), not placed by % (keepsRow).
  const [placing, setPlacing] = useState<{ id: string; box: Box; x: number; y: number; held?: "x" | "y"; offset?: Pt } | null>(null);
  // A free drag (phase 9): how it behaves (kept in this browser), what it pushes, touches and lines up with, the place it'd go into.
  const [dragPrefs, setDragPrefs] = useState<DragPrefs>(readDragPrefs);
  const [canvasMode, setCanvasMode] = useState<CanvasMode>(readCanvasMode);
  const [scaleContents, setScaleContents] = useState(readScaleContents);
  const changeDragPrefs = (p: Partial<DragPrefs>) =>
    setDragPrefs((was) => {
      const next = { ...was, ...p };
      saveDragPrefs(next);
      return next;
    });
  const [dragView, setDragView] = useState<{ pushed: Array<{ id: string; box: Box }>; touching: string[]; marks: Gap[]; into: { id: string; box: Box } | null } | null>(null);
  const [, setTick] = useState(0);
  // Focus mode (focus/): one element opened on its own, the part of it being edited, and the view to go back to.
  const [focus, setFocus] = useState<{ id: string; part: FocusPart | null; back: View; lite?: boolean } | null>(null);
  const [focusAll, setFocusAll] = useState(false);
  const glide = useRef(0);
  // A drawing opened in focus mode: its shapes as the frame measured them (page box, the matrix from their own
  // numbers to the page, their own box), and the shape a click asked the frame for.
  const [artInfo, setArtInfo] = useState<{ nodeId: string; parts: Array<{ id: string; tag: string; rect: Box; ctm: Matrix | null; box: Box }> } | null>(null);
  const artPick = useRef<{ requestId: string; done: (part: string | null) => void } | null>(null);
  const artSeq = useRef(0);
  // What a picture's pixels say (shared/pictureSense.ts), asked of the shop's frame; and its colours while they show.
  type PictureSensed = { colours: PictureColour[]; roles: PictureRoles | null; subject: PicturePoint | null };
  const senseWait = useRef<{ requestId: string; done: (r: PictureSensed | null) => void } | null>(null);
  const [pictureLook, setPictureLook] = useState<PictureLook | null>(null);
  // The words helper (AiWordsCard.tsx): the element it is open for; whether the store's switch is on is asked then.
  const [aiFor, setAiFor] = useState<string | null>(null);
  const aiStatusQ = useQuery({ queryKey: ["ai-pages-status"], queryFn: pagesAiStatus, enabled: aiFor !== null, staleTime: 60_000, retry: false });
  // A picture's sparkling stars in focus mode: the frame's search for their places, what it said, and the pen.
  const sparkleWait = useRef<{ requestId: string; done: (points: Array<{ x: number; y: number; s?: number }> | null, problem?: string) => void } | null>(null);
  const [sparkleFinding, setSparkleFinding] = useState(false);
  const [sparkleNote, setSparkleNote] = useState<string | null>(null);
  const [sparklePen, setSparklePen] = useState(false);
  // A 3D model in focus mode: its parts as the frame read them, the click asked about, and the points' pen.
  const [modelInfo, setModelInfo] = useState<{ nodeId: string; parts: ModelPartInfo[]; ready: boolean } | null>(null);
  const modelWait = useRef<{ requestId: string; done: (part: string | null, at: [number, number, number] | null) => void } | null>(null);
  const [spotPen, setSpotPen] = useState(false);
  // The page measured in the frame (speed per element: the page's budget).
  const perfWait = useRef<{ requestId: string; done: (s: Sample | null) => void } | null>(null);
  // The page's speed checked in the frame before publishing (perfLab → perfLabbed), and its last result.
  const labWait = useRef<{ requestId: string; done: (l: Lab | null) => void } | null>(null);
  const labResult = useRef<Lab | null>(null);
  // A world being baked in the frame (physicsBake → physicsBaked).
  const bakeWait = useRef<{ requestId: string; done: (k: BakedKeys | null) => void } | null>(null);
  // The video editor (focus mode on a video): open or not.
  const [videoEditor, setVideoEditor] = useState(false);
  // A picture open in focus mode: its own size (from the frame), for the crop's ratios.
  const [imgInfo, setImgInfo] = useState<{ nodeId: string; w: number; h: number } | null>(null);
  const history = useRef(new History());
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef<PagesAPI.PageDraft | null>(null);
  const keepScroll = useRef<number | null>(null);
  const revealNext = useRef<string | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const filter = useRef(new HoverFilter());
  const last = useRef<{ p: Pt; t: number; gone?: boolean } | null>(null);
  const down = useRef<Down | null>(null);
  const held = useRef(new Set<string>());

  const main = (draftQ.data?.main ?? langs.default) as Lang;
  const draft = draftQ.data?.draft ?? null;
  // The draft, or what it would start as (for the fields' words and for undo before the first change).
  const working = useMemo<PagesAPI.PageDraft | null>(() => {
    if (draft) return draft;
    if (!pageQ.data || !treeQ.data) return null;
    const i18n = ((pageQ.data as unknown as { i18n?: Record<string, { sections?: Array<{ sectionId: string; data: unknown }> }> }).i18n ?? {});
    return {
      version: 1, rev: 0, baseHash: "", startedAt: "", updatedAt: "", trash: [], tree: treeQ.data.tree,
      sections: (pageQ.data.sections ?? []).map((s) => ({
        id: s.id,
        type: String(s.type),
        data: s.data ?? {},
        isVisible: s.isVisible !== false,
        tr: Object.fromEntries((["ar", "en", "he"] as const).map((l) => [l, i18n[l]?.sections?.find((x) => x.sectionId === s.id)?.data]).filter(([, v]) => v)),
      })),
    };
  }, [draft, pageQ.data, treeQ.data]);
  latest.current = working;
  const index = useMemo(() => (working ? indexTree(working.tree) : treeQ.data ? indexTree(treeQ.data.tree) : null), [working, treeQ.data]);
  const sectionOf = (sid: string) => working?.sections.find((s) => s.id === sid);
  const heroSection = working?.sections.find((s) => s.type === "HERO" && s.isVisible) ?? working?.sections.find((s) => s.type === "HERO");
  const sectionTypes = useMemo(() => new Map((pageQ.data?.sections ?? []).map((s) => [s.id, String(s.type)])), [pageQ.data]);
  // On a phone the phone frame is fitted to the canvas by its width, and is as tall as the canvas shows: the page
  // scrolls inside it and none of it hides under the bars (phone.ts).
  // (A tablet's frame on a tablet too; where the fit would show a frame under three quarters of its size, as a
  // tablet's frame on a phone, it is shown whole instead.)
  const phoneFit = phone && (device === "phone" || device === "tablet") ? phoneFrame(canvas, DEVICES[device].w, 8, device === "phone" ? 0 : FIT_LEAST) : null;
  const dev: { w: number; h: number } = phoneFit ? { w: DEVICES[device].w, h: phoneFit.h } : DEVICES[device];
  // The store's own shop (a client's copy has its own): the frame waits until it is known.
  const { origin, known: shopKnown } = useShopOrigin();

  // A ticket for the shop's frame (again when the language changes after it got old).
  useEffect(() => {
    if (!id) return;
    if (ticket && Date.parse(ticket.expiresAt) - Date.now() > 60_000) return;
    let gone = false;
    PagesAPI.getPreviewTicket(id).then(
      (t) => !gone && setTicket(t),
      (e) => !gone && setTicketError(getApiErrorMessage(e)),
    );
    return () => {
      gone = true;
    };
  }, [id, shopLang, ticket]);

  // Store themes (header.storeTheme): the frame shows one before it is saved (?storeTheme=, its layout too).
  const themesQ = useQuery({ queryKey: ["store-themes", "full"], queryFn: loadStoreThemes, staleTime: 300_000 });
  const savedTheme = currentStoreTheme(settings.data?.header);
  const currentTheme = currentStoreThemeId(settings.data?.header, themesQ.data?.defaults);
  const shownTheme = themePreview ?? currentTheme;
  const shownThemeMode = themeMode === undefined ? (themePreview ? null : savedTheme?.mode ?? null) : themeMode;
  const currentCustom = !themePreview && savedTheme?.custom && typeof savedTheme.custom === "object" ? `&themeCustom=${encodeURIComponent(JSON.stringify(savedTheme.custom))}` : "";
  // Name the current design too: a framed visit may retain an earlier trial theme.
  const theme = `&storeTheme=${encodeURIComponent(shownTheme)}${shownThemeMode ? `&themeMode=${shownThemeMode}` : ""}${currentCustom}`;
  const src = ticket && origin && shopKnown ? `${origin}${shopLang === langs.default ? "" : `/${shopLang}`}/studio-frame?token=${encodeURIComponent(ticket.token)}${theme}` : "";
  const viewRefresh = useMemo(() => new PreviewRefresh(requestId => {
    const target = frameRef.current?.contentWindow;
    if (!target) throw new Error("Preview unavailable");
    target.postMessage({ source: SOURCE, type: "refreshView", requestId }, origin);
  }), [origin, src, frameKey]);
  useEffect(() => { viewRefresh.activate(); return () => viewRefresh.dispose(); }, [viewRefresh]);

  // What the shop's bridge says.
  useEffect(() => {
    liveView.current = false;
    setLayout(null);
    setSilent(false);
    // A new page in the frame: words being written there are gone with the old one, so the canvas takes the mouse again.
    setEditing(null);
    const quiet = window.setTimeout(() => setSilent(true), 20_000);
    let first = true;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frameRef.current?.contentWindow) return;
      const d = e.data as (BridgeLayout & { source?: string; type?: string }) | null;
      if (!d || d.source !== SOURCE) return;
      if (d.type === "ready") {
        liveView.current = (d as unknown as { liveView?: boolean }).liveView === true;
        // The frame (re)loaded by itself: no words are being written in it any more.
        setEditing(null);
      } else if (d.type === "pointPicked") {
        const value = d as unknown as { requestId?: unknown; candidates?: unknown };
        if (typeof value.requestId === "string" && Array.isArray(value.candidates)) pointSelection.current.resolve(value.requestId, value.candidates.filter((v): v is string => typeof v === "string").slice(0, 100));
      } else if (d.type === "inkOf") {
        const m = d as unknown as { nodeId?: unknown; ink?: unknown };
        if (typeof m.nodeId === "string") setInk({ nodeId: m.nodeId, ink: m.ink && typeof m.ink === "object" ? (m.ink as InkReading) : null });
      } else if (d.type === "artParts") {
        const m = d as unknown as { nodeId?: unknown; parts?: unknown };
        if (typeof m.nodeId === "string" && Array.isArray(m.parts)) {
          const parts = m.parts
            .filter((x): x is { id: string; tag: string; rect: Box; ctm: Matrix | null; box: Box } => Boolean(x) && typeof (x as { id?: unknown }).id === "string" && typeof (x as { rect?: unknown }).rect === "object")
            .slice(0, 200);
          setArtInfo({ nodeId: m.nodeId, parts });
        }
      } else if (d.type === "artPicked") {
        const m = d as unknown as { requestId?: unknown; part?: unknown };
        const wait = artPick.current;
        if (wait && m.requestId === wait.requestId) {
          artPick.current = null;
          wait.done(typeof m.part === "string" ? m.part : null);
        }
      } else if (d.type === "perfLabbed") {
        const m = d as unknown as Partial<Lab> & { requestId?: unknown };
        const wait = labWait.current;
        if (wait && m.requestId === wait.requestId) {
          labWait.current = null;
          wait.done({ fps: Number(m.fps) || 0, slow: Number(m.slow) || 0, longMs: Number(m.longMs) || 0, cls: Number(m.cls) || 0, ms: Number(m.ms) || 0 });
        }
      } else if (d.type === "physicsBaked") {
        const m = d as unknown as { requestId?: unknown; keys?: unknown };
        const wait = bakeWait.current;
        if (wait && m.requestId === wait.requestId) {
          bakeWait.current = null;
          const keys = m.keys && typeof m.keys === "object" && !Array.isArray(m.keys) ? (m.keys as BakedKeys) : null;
          wait.done(keys ? Object.fromEntries(Object.entries(keys).filter(([k, v]) => /^[A-Za-z0-9_-]{1,64}$/.test(k) && Array.isArray(v)).map(([k, v]) => [k, v.slice(0, 16)])) : null);
        }
      } else if (d.type === "perfSampled") {
        const m = d as unknown as Sample & { requestId?: unknown };
        const wait = perfWait.current;
        if (wait && m.requestId === wait.requestId) {
          perfWait.current = null;
          wait.done({ fps: Number(m.fps) || 0, longMs: Number(m.longMs) || 0, animations: Number(m.animations) || 0, canvases: Number(m.canvases) || 0, videos: Number(m.videos) || 0, nodes: Number(m.nodes) || 0 });
        }
      } else if (d.type === "modelParts") {
        const m = d as unknown as { nodeId?: unknown; parts?: unknown; ready?: unknown };
        if (typeof m.nodeId === "string" && Array.isArray(m.parts)) setModelInfo({ nodeId: m.nodeId, parts: (m.parts as ModelPartInfo[]).filter((x) => x && typeof x.key === "string").slice(0, 120), ready: m.ready === true });
      } else if (d.type === "modelPicked") {
        const m = d as unknown as { requestId?: unknown; part?: unknown; at?: unknown };
        const wait = modelWait.current;
        if (wait && m.requestId === wait.requestId) {
          modelWait.current = null;
          wait.done(typeof m.part === "string" ? m.part : null, Array.isArray(m.at) && m.at.length === 3 ? (m.at as [number, number, number]) : null);
        }
      } else if (d.type === "imageInfo") {
        const m = d as unknown as { nodeId?: unknown; w?: unknown; h?: unknown };
        if (typeof m.nodeId === "string" && typeof m.w === "number" && typeof m.h === "number") setImgInfo({ nodeId: m.nodeId, w: m.w, h: m.h });
      } else if (d.type === "sparkleFound") {
        const m = d as unknown as { requestId?: unknown; points?: unknown; problem?: unknown };
        const wait = sparkleWait.current;
        if (wait && m.requestId === wait.requestId) {
          sparkleWait.current = null;
          const points = Array.isArray(m.points) ? (m.points as Array<{ x: number; y: number; s?: number }>).filter((p) => p && typeof p.x === "number" && typeof p.y === "number").slice(0, 80) : null;
          wait.done(points, typeof m.problem === "string" ? m.problem : undefined);
        }
      } else if (d.type === "pictureSensed") {
        const m = d as unknown as { requestId?: unknown; colours?: unknown; roles?: unknown; subject?: unknown };
        const wait = senseWait.current;
        if (wait && m.requestId === wait.requestId) {
          senseWait.current = null;
          const hex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
          const colours = Array.isArray(m.colours) ? (m.colours as PictureColour[]).filter((c) => c && hex(c.hex) && typeof c.share === "number").slice(0, 8) : null;
          const r = m.roles as PictureRoles | null | undefined, at = m.subject as PicturePoint | null | undefined;
          wait.done(colours ? {
            colours,
            roles: r && hex(r.ground) && hex(r.ink) && hex(r.accent) ? { ground: r.ground, ink: r.ink, accent: r.accent } : null,
            subject: at && typeof at.x === "number" && typeof at.y === "number" ? { x: Math.max(0, Math.min(100, Math.round(at.x))), y: Math.max(0, Math.min(100, Math.round(at.y))) } : null,
          } : null);
        }
      } else if (d.type === "viewUpdated") {
        pointSelection.current.cancel();
        const requestId = (d as unknown as { requestId?: unknown }).requestId;
        if (typeof requestId === "string") viewRefresh.acknowledge(requestId);
      } else if (d.type === "motionStateRequest") {
        frameRef.current?.contentWindow?.postMessage({source:SOURCE,type:"motionLive",on:liveRef.current},origin);
      } else if (d.type === "layout") {
        window.clearTimeout(quiet);
        setLayout(d);
        // Back where it was after the frame reloaded with a change; then a new or moved element comes into view.
        if (keepScroll.current !== null && keepScroll.current > 0) {
          frameRef.current?.contentWindow?.postMessage({ source: SOURCE, type: "scrollTo", y: keepScroll.current }, origin);
        }
        keepScroll.current = null;
        const want = revealNext.current;
        if (want && d.items.some((i) => i.kind === "node" && i.id === want)) {
          revealNext.current = null;
          frameRef.current?.contentWindow?.postMessage({ source: SOURCE, type: "reveal", nodeId: want }, origin);
        }
        if (first) {
          first = false;
          const post = (m: Record<string, unknown>) => frameRef.current?.contentWindow?.postMessage({ source: SOURCE, ...m }, origin);
          if (liveRef.current) post({ type: "motionLive", on: true });
          else if (playNext.current) post({ type: "motionPlay", nodeId: playNext.current });
          playNext.current = null;
        }
      } else if (d.type === "textEdited" || d.type === "textCancelled") {
        const m = d as unknown as { sectionId: string; path: string; value?: string };
        setEditing(null);
        canvasRef.current?.focus({ preventScroll: true });
        if (d.type === "textEdited") onTextEdited.current(m.sectionId, m.path, String(m.value ?? ""));
      } else if (d.type === "nodeEdited" || d.type === "nodeCancelled") {
        const m = d as unknown as { nodeId: string; value?: string };
        setEditing(null);
        canvasRef.current?.focus({ preventScroll: true });
        if (d.type === "nodeEdited") onNodeEdited.current(m.nodeId, String(m.value ?? ""));
      } else if (d.type === "libWordEdited" || d.type === "libWordCancelled") {
        const m = d as unknown as { nodeId: string; from?: string; value?: string };
        setEditing(null);
        canvasRef.current?.focus({ preventScroll: true });
        if (d.type === "libWordEdited") onLibWordEdited.current(m.nodeId, String(m.from ?? ""), String(m.value ?? ""));
      } else if (d.type === "partEdited" || d.type === "partCancelled") {
        const m = d as unknown as { nodeId: string; path: string; line?: number; lang: Lang; value?: string };
        setEditing(null);
        canvasRef.current?.focus({ preventScroll: true });
        if (d.type === "partEdited") onPartEdited.current(m.nodeId, m.path, m.line, m.lang, String(m.value ?? ""));
      } else if (d.type === "key") {
        onFrameKey.current((d as unknown as { action?: string }).action);
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      pointSelection.current.cancel();
      window.clearTimeout(quiet);
    };
  }, [src, origin, frameKey, viewRefresh]);

  const send = useCallback(
    (msg: Record<string, unknown>) => frameRef.current?.contentWindow?.postMessage({ source: SOURCE, ...msg }, origin),
    [origin],
  );

  // The canvas's size, and the frame fitted into it.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCanvas({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // The canvas itself never scrolls: its view is the pan and the zoom. A browser still scrolls a box that cuts
  // what sticks out of it when something inside is brought into sight (a frame bigger than the canvas showing
  // one of its elements, the words being written); the pointer would then be off by that much, so it's put back.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const still = () => {
      for (let box: HTMLElement | null = el; box && box !== document.body; box = box.parentElement) {
        if (!box.scrollLeft && !box.scrollTop) continue;
        const cs = getComputedStyle(box);
        if (box === el || cs.overflowX === "hidden" || cs.overflowX === "clip") box.scrollLeft = 0;
        if (box === el || cs.overflowY === "hidden" || cs.overflowY === "clip") box.scrollTop = 0;
      }
    };
    document.addEventListener("scroll", still, true);
    return () => document.removeEventListener("scroll", still, true);
  }, []);
  const fit = useCallback(() => {
    pointSelection.current.cancel();
    cancelAnimationFrame(glide.current);
    homeView.current = null;
    if (!canvas.w) return;
    if (phoneFit) {
      setZoom(phoneFit.zoom);
      setPan({ x: Math.round((canvas.w - dev.w * phoneFit.zoom) / 2), y: 8 });
      return;
    }
    const z = Math.min(1, (canvas.w - 48) / dev.w, (canvas.h - 48) / dev.h);
    setZoom(z);
    setPan({ x: Math.round((canvas.w - dev.w * z) / 2), y: Math.round(Math.max(24, (canvas.h - dev.h * z) / 2)) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvas.w, canvas.h, dev.w, dev.h, phoneFit?.zoom]);
  useEffect(() => fit(), [fit]);

  const measured = useMemo(() => (index && layout ? shapesOf(index, layout, pan, zoom) : { shapes: [] as Shape[], extras: new Map<string, Extra>(), up: new Map<string, string | null>() }), [index, layout, pan, zoom]);
  const shapes = measured.shapes;
  const extras = measured.extras;
  /** The parent of every measured thing that isn't a tree node (a field, a piece of a section or scene). */
  const up = measured.up;
  const lockedIn = useMemo(() => (index ? withInside(index, locked) : new Set<string>()), [index, locked]);
  const pickableShapes = useMemo(() => shapes.filter(x => (deepSelection || !x.id.startsWith("detail:")) && (!index || !pathTo(index, x.id, up).some(id => lockedIn.has(id)))), [shapes, deepSelection, index, up, lockedIn]);
  const grid = useMemo(() => new SpatialGrid(pickableShapes, 64, { x: 0, y: 0, w: canvas.w, h: canvas.h }), [pickableShapes, canvas.w, canvas.h]);
  const shapeOf = (sid: string | null) => (sid ? shapes.find((s) => s.id === sid) ?? null : null);
  const frameBox: Box = { x: pan.x, y: pan.y, w: dev.w * zoom, h: dev.h * zoom };
  // The page moved under a still pointer (the wheel, the canvas coming closer, a change): the highlight is what's
  // under the pointer now, not what was there before; it's what a click would pick.
  useEffect(() => {
    // (Not once the pointer has left the canvas: its last place is only kept for "Choose object".)
    const at = last.current && !last.current.gone ? last.current.p : null;
    if (!at || down.current) return;
    const inside = at.x >= pan.x && at.x <= pan.x + dev.w * zoom && at.y >= pan.y && at.y <= pan.y + dev.h * zoom;
    const now = inside ? pickAt(grid.near(at), at) : null;
    if ((now?.id ?? null) === filter.current.current) return;
    filter.current.reset();
    setHovered(filter.current.push(performance.now(), now?.id ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid]);

  const local = (e: { clientX: number; clientY: number }): Pt => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const inFrame = (p: Pt) => p.x >= frameBox.x && p.x <= frameBox.x + frameBox.w && p.y >= frameBox.y && p.y <= frameBox.y + frameBox.h;
  const select = (sid: string | null, reveal = false) => {
    pointSelection.current.cancel();
    setSelected(sid);
    setMore([]);
    if (!reveal || !sid || !index) return;
    const x = extras.get(sid);
    if (x?.kind === "region") { const shape = shapeOf(sid); if (shape && layout) send({ type: "scrollTo", y: Math.max(0, (shape.box.y - pan.y) / zoom + layout.scroll.y - dev.h / 3) }); return; }
    if (x?.kind === "slot") return send({ type: "reveal", owner: x.owner, sectionId: x.sectionId, path: x.path });
    if (x?.kind === "part") return send({ type: "reveal", owner: x.owner, part: x.name, n: x.n });
    if (x?.kind === "detail") { const shape = shapeOf(sid); if (shape && layout) send({ type: "scrollTo", y: Math.max(0, (shape.box.y - pan.y) / zoom + layout.scroll.y - dev.h / 3) }); return; }
    if (x?.kind === "auto") return send({ type: "reveal", owner: x.owner });
    if (x?.kind === "block") return send({ type: "reveal", block: x.block });
    const n = index.nodes.get(sid)?.node;
    if (n?.type === "legacy") send({ type: "reveal", sectionId: n.props.sectionId });
    else if (n?.type === "roseBlock") send({ type: "reveal", block: n.props.block });
    else if (n && n.type !== "page") send({ type: "reveal", nodeId: n.id });
  };
  // The one panel follows what is going on (plan ر2). Picking something on the page opens its settings there (the
  // page itself: the page's), and letting go of it goes back to what the panel showed. Not while the settings float
  // beside the element instead, nor while the store's look is open (its looks are tried on whatever is picked).
  const pageRoot = index?.root ?? null;
  useEffect(() => {
    if (act !== "edit" && act !== "page") { actBack.current = act; setActBefore(act); }
  }, [act]);
  useEffect(() => {
    if (!onePanel || beside) return;
    if (selected) {
      setAct((a) => (a === "look" ? a : selected === pageRoot ? "page" : "edit"));
      setPanelOpen(true);
    } else setAct((a) => (a === "edit" || a === "page" ? actBack.current : a));
  }, [selected, pageRoot, onePanel, beside]);
  // A phone's sheet does as the one panel (plan ر8): the page itself picked is the page's job, anything else its
  // editing; the store's look keeps the side tab in step with its own tab.
  useEffect(() => {
    if (!phone || !sheet || !pageRoot) return;
    if (sheetView === "page" && selected && selected !== pageRoot) setSheetView("edit");
    else if (sheetView === "edit" && selected === pageRoot) setSheetView("page");
  }, [phone, sheet, sheetView, selected, pageRoot]);
  useEffect(() => {
    if (phone && sheet && sheetView === "look") setLeftTab(lookTab === "theme" ? "layers" : lookTab);
  }, [phone, sheet, sheetView, lookTab]);
  // A phone's first time: its sheet opens on the first-time card, as the computer's panel shows it.
  const welcomeSheet = useRef(false);
  useEffect(() => {
    if (!phone || !welcome || !pageRoot || welcomeSheet.current) return;
    welcomeSheet.current = true;
    openSheet("add");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, welcome, pageRoot]);
  // The side tab (what the two columns went by) and the panel's action say the same thing: the rest of the editor
  // still asks for a tab by name (the Add panel from a button, the styles from a tool).
  useEffect(() => {
    if (!onePanel) return;
    if (leftTab === "add") { setAct("add"); setPanelOpen(true); }
    else if (leftTab === "styles" || leftTab === "looks") { setLookTab(leftTab); setAct("look"); setPanelOpen(true); }
  }, [leftTab, onePanel]);
  useEffect(() => {
    if (!onePanel) return;
    const tab = act === "add" ? "add" : act === "look" && lookTab !== "theme" ? lookTab : "layers";
    setLeftTab((was) => (was === tab ? was : tab));
    setThemeOpen(act === "look" && lookTab === "theme");
  }, [act, lookTab, onePanel]);

  /* ------------------------------------------------------------ changes */
  const pickPoint = (point: Pt, done: (ids: string[]) => void) => {
    if (!index) return;
    const fallback = candidateStack(pickableShapes, point, [], index, up, lockedIn, deepSelection);
    const requestId = pointSelection.current.request(fallback, painted => done(candidateStack(pickableShapes, point, painted, index, up, lockedIn, deepSelection)));
    send({ type: "pickPoint", requestId, x: (point.x - pan.x) / zoom, y: (point.y - pan.y) / zoom });
  };

  const reload = async () => {
    // Compatibility with a frame opened before the live-view protocol was deployed.
    if (!liveView.current) {
      keepScroll.current = layout?.scroll.y ?? 0;
      setFrameKey(k => k + 1);
      return;
    }
    try {
      await viewRefresh.refresh();
      if (playNext.current) {
        send({ type: "motionPlay", nodeId: playNext.current });
        playNext.current = null;
      }
    } catch (error) {
      if (error instanceof PreviewRefreshCancelled) return;
      toast.error(tr("التغيير محفوظ، لكن تحديث المعاينة تعذّر. جرّب زر تحديث المعاينة.", "The change is saved, but the preview could not update. Try Refresh preview."), { description: getApiErrorMessage(error), durationMs: 7000 });
    }
  };
  /** Sends changes to the draft; records how to undo them unless it is an undo/redo itself. */
  // The shared-style draft also reconciles inside the existing preview document.
  const ss = useSiteStyles(reload);
  // The design variables (designTokens.tsx): every picker offers them; the preview shows their draft.
  const dt = useDesignTokens(reload);
  // Main components (ComponentsPanel.tsx): made here, used with variants and own changes.
  const componentsQ = useComponents();
  // Collections (CollectionsStudio.tsx): lists of their items, and elements connected to their fields.
  const collectionsQ = useCollections();
  const run = (label: string, ops: PagesAPI.PageDraftOp[], opts: { reload?: boolean; travel?: HistoryDirection } = {}) => {
    const next = queue.current.then(() => runNow(label, ops, opts));
    queue.current = next.catch(() => {});
    return next;
  };
  const runNow = async (label: string, ops: PagesAPI.PageDraftOp[], opts: { reload?: boolean; travel?: HistoryDirection }) => {
    const at = latest.current;
    if (!at) return false;
    const applied: PagesAPI.PageDraftOp[] = [];
    setBusy(true);
    try {
      const sendBatch = async (chunk: PagesAPI.PageDraftOp[], rev?: number) => (await PagesAPI.changePageDraft(id, chunk, rev)).draft;
      const onApplied = (draft: PagesAPI.PageDraft, chunk: PagesAPI.PageDraftOp[]) => {
        applied.push(...chunk);
        latest.current = draft;
        qc.setQueryData(["pages", id, "draft"], { draft, main });
      };
      if (opts.travel) {
        if (!(await travelDraftHistory(history.current, opts.travel, at, main, sendBatch, onApplied))) return false;
      } else {
        await sendDraftBatches(ops, at, sendBatch, onApplied);
        history.current.push({ label, ops, undo: undoOf(ops, at, main) });
      }
      if (opts.reload !== false) await reload();
      return true;
    } catch (e) {
      // A later batch may fail after earlier ones were saved: those still have an undo.
      if (applied.length) {
        if (!opts.travel) history.current.push({ label, ops: applied, undo: undoOf(applied, at, main) });
        await reload();
      }
      if (statusOf(e) === 409) {
        await draftQ.refetch();
        await reload();
        toast.error(tr("المسودة تغيّرت من شاشة ثانية: رجعنا حمّلناها", "The draft changed in another window: it was loaded again"));
      } else {
        // The API never answered (it was restarting, the connection stalled): said as it is, and the editor is free again.
        const timedOut = (e as { code?: string } | null)?.code === "ECONNABORTED";
        toast.error(tr("ما انحفظ التغيير", "The change wasn't saved"), { description: timedOut ? say("الخادم تأخّر كتير بالرد. جرّب كمان مرة.|The server took too long to answer. Try again.|השרת התעכב מדי בתשובה. נסה שוב.") : getApiErrorMessage(e) });
      }
      return false;
    } finally {
      setBusy(false);
      setTick((t) => t + 1);
    }
  };
  const undoLast = () => run("", [], { travel: "undo" });
  const redoLast = () => run("", [], { travel: "redo" });
  /** Back (negative) or forward through the history, one change at a time; stops at one that fails. */
  const stepHistory = async (n: number) => {
    setHistoryOpen(false);
    for (let i = 0; i < Math.abs(n); i++) {
      if (!(await run("", [], { travel: n < 0 ? "undo" : "redo" }))) break;
    }
  };
  const onFrameKey = useRef<(action?: string) => void>(() => {});
  onFrameKey.current = (action) => void (action === "redo" ? redoLast() : action === "undo" ? undoLast() : undefined);
  const setField = (sectionId: string, path: Array<string | number>, value: unknown, lang: Lang = main, reloadAfter = true) =>
    run(tr("تعديل", "Edit"), [{ op: "setField", sectionId, lang, path, value }], { reload: reloadAfter });

  // A word written in place: saved in the language shown (the frame already shows it).
  const onTextEdited = useRef<(sectionId: string, path: string, value: string) => void>(() => {});
  onTextEdited.current = (sectionId, path, value) => {
    const p = parsePath(path);
    // A scene's word names its language in its path (…title.en): kept with the main words.
    const lang = wordLang(path) ? main : shopLang;
    const before = fieldValue(sectionOf(sectionId), lang, main, p);
    if ((typeof before === "string" ? before : "") === value) return;
    void setField(sectionId, p, value, lang, false);
  };
  // A tree element's words written in place: saved in the language shown, as formatted words when they carry any.
  const onNodeEdited = useRef<(nodeId: string, value: string) => void>(() => {});
  onNodeEdited.current = (nodeId, value) => {
    const n = index?.nodes.get(nodeId)?.node;
    if (!n) return;
    const field = n.type === "button" ? "label" : "text";
    const words = { ...((n.props[field] ?? {}) as Record<string, string>) };
    if ((words[shopLang] ?? "") === value) return;
    if (value.trim()) words[shopLang] = value;
    else delete words[shopLang];
    const rich = Object.values(words).some((w) => RICH_TAG.test(w));
    void change(tr("الكلام", "The words"), [{ op: "setProps", nodeId, props: { ...n.props, [field]: words, rich: rich || undefined } }]);
  };
  const partContentOf = (sid: string | null) => {
    const part = sid ? extras.get(sid) : undefined;
    if (part?.kind !== "detail" || !part.owner.startsWith("n:") || typeof part.text !== "string") return null;
    const owner = index?.nodes.get(part.owner.slice(2))?.node;
    const binding = owner ? contentBinding(owner.props, part.text, shopLang, main, part.propPath, part.propLine, owner.type) : null;
    return owner && binding ? { part, owner, binding } : null;
  };
  const savePartContent = (sid: string | null, value: string) => {
    const bound = partContentOf(sid); if (!bound) return;
    const props = replaceContent(bound.owner.props, bound.binding, shopLang, value, main, bound.owner.type);
    if (props) void change(tr("الكلام", "The words"), [{ op: "setProps", nodeId: bound.owner.id, props }]);
  };
  /** A theme library piece's words written over on the page (the frame's "libWordEdited"): its own words for that text. */
  const onLibWordEdited = useRef<(nodeId: string, from: string, value: string) => void>(() => {});
  onLibWordEdited.current = (nodeId, from, value) => {
    const n = index?.nodes.get(nodeId)?.node;
    if (!n || n.type !== "lib" || !from || from.length > 400 || value.length > 600) return;
    void change(say("كلام قطعة المكتبة|The library piece's words|המילים של פריט הספרייה"), [{ op: "setProps", nodeId, props: withLibWord(n.props ?? {}, from, shopLang, value) }]);
  };
  const onPartEdited = useRef<(nodeId: string, path: string, line: number | undefined, lang: Lang, value: string) => void>(() => {});
  onPartEdited.current = (nodeId, path, line, lang, value) => {
    const owner = index?.nodes.get(nodeId)?.node;
    if (!owner || !["ar", "en", "he"].includes(lang) || typeof path !== "string") return;
    const props = replaceContent(owner.props, { path: parsePath(path), line, value: "" }, lang, value, main, owner.type);
    if (props) void change(tr("الكلام", "The words"), [{ op: "setProps", nodeId, props }]);
  };
  /** Writing a heading's, text's or button's words on the page (with its formatting bar). */
  const startNodeText = (sid: string | null) => {
    const n = sid ? index?.nodes.get(sid)?.node : undefined;
    if (!n || !WRITABLE.has(n.type)) return false;
    setEditing({ nodeId: n.id });
    send({ type: "editNode", nodeId: n.id, lines: n.type === "text", linkable: n.type !== "button" });
    return true;
  };
  const startText = (sid: string | null) => {
    pointSelection.current.cancel();
    const bound = partContentOf(sid);
    if (bound) {
      setEditing({ nodeId: bound.owner.id });
      send({ type: "editPart", nodeId: bound.owner.id, target: bound.part.target, path: bound.binding.path.join("."), line: bound.binding.line, lang: shopLang, value: bound.binding.value });
      return true;
    }
    if (startNodeText(sid)) return true;
    const x = sid ? extras.get(sid) : undefined;
    if (!x || x.kind !== "slot" || x.edit === "media" || x.edit === "list") return false;
    const v = fieldValue(sectionOf(x.sectionId), wordLang(x.path) ? main : shopLang, main, parsePath(x.path));
    setEditing({ sectionId: x.sectionId, path: x.path });
    send({ type: "editText", sectionId: x.sectionId, path: x.path, value: typeof v === "string" ? v : undefined });
    return true;
  };

  const pageKids = working?.tree.root.children ?? [];
  /** Where a rose scene that has no place yet sits among the page's items (by where it shows). */
  const indexAt = (sid: string) => {
    const s = shapes.find((x) => x.id === sid);
    if (!s) return pageKids.length;
    const after = pageKids.findIndex((n) => {
      const o = shapes.find((x) => x.id === n.id);
      // An empty scene (nothing to show) sits right where the next item starts.
      return o && (o.box.y > s.box.y || (s.box.h < 1 && o.box.y >= s.box.y));
    });
    return after < 0 ? pageKids.length : after;
  };
  const moveItem = (sid: string, delta: number) => {
    const x = extras.get(sid);
    const block = x?.kind === "block" ? x.block : index?.nodes.get(sid)?.node.type === "roseBlock" ? String(index.nodes.get(sid)!.node.props.block) : null;
    const at = pageKids.findIndex((n) => n.id === sid);
    if (at >= 0) return run(tr("نقل", "Move"), [{ op: "move", nodeId: sid, index: at + delta }]);
    if (block) {
      const here = indexAt(sid);
      return run(tr("نقل", "Move"), [{ op: "placeBlock", block: block as "seasons", index: Math.max(0, here + (delta < 0 ? -1 : 1)) }]);
    }
  };

  const saveTheme = async () => {
    if (!themePreview && themeMode === undefined) return;
    setThemeSaving(true);
    try {
      const id = themePreview ?? currentTheme;
      await saveStoreTheme(id === ROSE_ID ? { id: ROSE_ID } : { ...(id === currentTheme ? savedTheme : {}), id, mode: shownThemeMode });
      await qc.invalidateQueries({ queryKey: ["settings"] });
      setThemePreview(null);
      setThemeMode(undefined);
      reload();
      toast.success(tr("انحفظ الثيم لكل المتجر", "The theme was saved for the whole store"));
    } catch (e) {
      toast.error(tr("ما انحفظ الثيم", "The theme wasn't saved"), { description: getApiErrorMessage(e) });
    } finally {
      setThemeSaving(false);
    }
  };
  /** The page scrolled top to bottom in the frame with everything moving, measured (StudioBridge perfLab). */
  const runLab = useCallback(() => new Promise<Lab | null>((resolve) => {
    const requestId = `lab${++artSeq.current}`;
    const timer = window.setTimeout(() => { if (labWait.current?.requestId === requestId) labWait.current = null; resolve(null); }, 15000);
    labWait.current = { requestId, done: (l) => { window.clearTimeout(timer); resolve(l); } };
    send({ type: "perfLab", requestId });
  }), [send]);
  // Publishing: the speed is checked first (with nothing over the frame), then the dialog shows it.
  const [labShown, setLabShown] = useState<Lab | null | "waiting">(null);
  const askPublish = async () => {
    // No page in the frame yet: nothing to check.
    if (!frameReady) { labResult.current = null; setLabShown(null); setAsking({ kind: "publish", force: false }); return; }
    setLabShown("waiting");
    const l = await runLab();
    labResult.current = l;
    setLabShown(l);
    setAsking({ kind: "publish", force: false });
  };
  // Real shoppers' speed lately (RUM), asked for when the page itself is picked.
  const rumAlerts = useQuery({ queryKey: ["rum-alerts"], queryFn: SpeedAPI.getRumAlerts, enabled: Boolean(index) && selected === index?.root, staleTime: 10 * 60_000, retry: false });
  /** Back to the page as it was before its last publish (its revision), after shoppers' speed got worse. */
  const rollback = async (revisionId: string) => {
    setBusy(true);
    try {
      await PagesAPI.restorePageRevision(id, revisionId, "Back after shoppers' speed got worse");
      toast.success(tr("رجعت الصفحة للنسخة اللي قبل", "The page went back to the version before"));
      await Promise.all([qc.invalidateQueries({ queryKey: ["pages", id] }), qc.invalidateQueries({ queryKey: ["rum-alerts"] })]);
      reload();
    } catch (e) {
      toast.error(tr("ما رجعت الصفحة", "The page didn't go back"), { description: getApiErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const publish = async (force: boolean, options: PagesAPI.PublishPageOptions = {}) => {
    setBusy(true);
    try {
      const page = pageQ.data;
      if (!page) return;
      const result = await PagesAPI.publishPageDraft(id, force, { ...options, rev: draft?.rev, expectedPublication: { status: page.status, slug: page.slug, publishAt: page.publishAt ?? null, unpublishAt: page.unpublishAt ?? null } });
      setCommerceIssues([]);
      // The speed checked before this publish is what the next one is compared with.
      keepLab(id, labResult.current);
      history.current = new History();
      await Promise.all([qc.invalidateQueries({ queryKey: ["pages", id] }), qc.invalidateQueries({ queryKey: ["pages"] })]);
      setAsking(null);
      if (result.publication?.state === "scheduled") toast.success(tr("انحفظ المحتوى حسب موعد النشر", "Content saved for the scheduled publication"));
      else if (result.publication?.state === "expired") toast.success(tr("انحفظ المحتوى؛ موعد إتاحة الصفحة منتهي", "Content saved; the publication window has ended"));
      else if (result.delivery?.state === "delivered") toast.success(tr("انحفظ النشر وتحدّث الموقع", "Publication saved and storefront refreshed"));
      else toast.success(tr("انحفظ النشر؛ تحديث الموقع لسه بحاجة تحقق", "Publication saved; storefront refresh still needs verification"));
      reload();
    } catch (e) {
      const code = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
      if (statusOf(e) === 409 && code === "PAGE_CHANGED") setAsking({ kind: "publish", force: true, options });
      else if (code === "COMMERCE_PAGE_INVALID") {
        const issues = (e as { response?: { data?: { issues?: Array<{ code: string; nodeType: string }> } } }).response?.data?.issues;
        setCommerceIssues(Array.isArray(issues) ? issues : []);
        setAsking(null);
        toast.error(tr("راجع عناصر التجارة قبل النشر", "Review the commerce objects before publishing"));
      }
      else if (code === "PUBLICATION_CHANGED" || code === "DRAFT_CHANGED") {
        setAsking(null);
        await qc.invalidateQueries({ queryKey: ["pages", id] });
        toast.error(tr("حالة الصفحة أو المسودة تغيّرت؛ راجعها قبل النشر", "The page status or draft changed; review it before publishing"));
        reload();
      }
      else toast.error(tr("ما انتشرت التغييرات", "The changes weren't published"), { description: getApiErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };
  const discard = async () => {
    setBusy(true);
    try {
      await PagesAPI.discardPageDraft(id);
      history.current = new History();
      await qc.invalidateQueries({ queryKey: ["pages", id] });
      setAsking(null);
      reload();
    } finally {
      setBusy(false);
    }
  };

  /* ---------------------------------------------------------- pointer */

  const movePart = (d: Down, point: Pt) => {
    if (!d.partMove || !layout) return null;
    const documentPoint = (p: Pt) => ({ x: (p.x - pan.x) / zoom + layout.scroll.x, y: (p.y - pan.y) / zoom + layout.scroll.y });
    const offset = partDragOffset(d.partMove.parent, documentPoint(d.p), documentPoint(point), d.partMove.start);
    if (offset) send({ type: "previewLook", reset: true, inlineBox: d.partMove.inlineBox, target: d.partMove.target, vars: { ...d.partMove.vars, ...previewOf("moveX", offset.x), ...previewOf("moveY", offset.y) } });
    return offset;
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const p = local(e);
    const d = down.current;
    if (d && d.pointerId !== e.pointerId) return;
    if (d) {
      if (Math.hypot(p.x - d.p.x, p.y - d.p.y) > 4) d.moved = true;
      if (d.partMove && d.moved) { movePart(d, p); return; }
      if (d.grab && d.moved) {
        // Carried to the top or the bottom of what shows of the frame, the page scrolls by itself: a part out of
        // sight can be reached without letting go (only the way the pointer went since the press).
        d.at = p; d.keys = { shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey };
        // Sideways too: a frame wider than the canvas (zoomed in) has a part out of sight, and the canvas moves.
        // The speed is in screen pixels (EDGE_FASTEST a tick at most), so it feels the same at any zoom.
        const ex = d.analytic ? 0 : edgeScroll(p.x, Math.max(frameBox.x, 0), Math.min(frameBox.x + frameBox.w, canvas.w), 56, EDGE_FASTEST);
        const ey = d.analytic ? 0 : edgeScroll(p.y, Math.max(frameBox.y, 0), Math.min(frameBox.y + frameBox.h, canvas.h), 56, EDGE_FASTEST);
        d.edge = { x: ex > 0 && p.x > d.p.x + 4 || ex < 0 && p.x < d.p.x - 4 ? ex : 0, y: ey > 0 && p.y > d.p.y + 4 || ey < 0 && p.y < d.p.y - 4 ? ey : 0 };
        if (d.edge.x || d.edge.y) edgeScrolling();
        // Placed freely: it moves over its holder, meets what's beside it, or goes into another place.
        if (d.free) return moveFree(d, p, e);
        const n = nodeOf(d.grab);
        const t = n ? dropAt(p, n, d.group) : null;
        setDrop((was) => (was && t && was.parentId === t.parentId && was.index === t.index ? was : t));
        return;
      }
      if (d.panning) {
        if (d.moved) homeView.current = null;
        setPan({ x: d.pan.x + p.x - d.p.x, y: d.pan.y + p.y - d.p.y });
        return;
      }
      if (d.moved && !d.grab && !d.touch && inFrame(d.p)) {
        setMarquee({ a: d.p, b: p });
        return;
      }
      if (d.touch && d.moved) {
        send({ type: "scrollBy", dx: 0, dy: (d.y - p.y) / zoom });
        d.y = p.y;
        return;
      }
    }
    const heading = last.current ? { x: p.x - last.current.p.x, y: p.y - last.current.p.y } : null;
    last.current = { p, t: e.timeStamp };
    const now = inFrame(p) ? pickAt(grid.near(p), p, { heading }) : null;
    setHovered(filter.current.push(e.timeStamp, now?.id ?? null));
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    pointSelection.current.cancel();
    if (busy || editing || e.button > 1 || down.current && down.current.pointerId !== e.pointerId) return;
    // The canvas stops where it is (it may be gliding to the last pick): what's pressed stays under the pointer,
    // and the press isn't given up by the zoom changing under it.
    cancelAnimationFrame(glide.current);
    const p = local(e);
    if (focus && e.button === 0 && !panMode && inFrame(p)) {
      const fb = shapeOf(focus.id)?.box;
      if (fb && (p.x < fb.x - 6 || p.x > fb.x + fb.w + 6 || p.y < fb.y - 6 || p.y > fb.y + fb.h + 6)) closeFocus();
      else if (fb && sparklePen && index?.nodes.get(focus.id)?.node.type === "image") {
        const n = index.nodes.get(focus.id)!.node;
        const props = (n.props ?? {}) as Record<string, unknown>;
        const was = (props.sparkle as Sparkle | undefined) ?? { points: [] };
        if (was.points.length < 80) {
          const at = { x: Math.round(((p.x - fb.x) / fb.w) * 1000) / 1000, y: Math.round(((p.y - fb.y) / fb.h) * 1000) / 1000 };
          if (at.x >= 0 && at.x <= 1 && at.y >= 0 && at.y <= 1) void change(say("نجمة جديدة|A new star|כוכב חדש"), [{ op: "setProps", nodeId: n.id, props: { ...props, sparkle: { ...was, points: [...was.points, at] } } }]);
        }
        return;
      }
      else if (fb && focusModel && index) {
        const n = index.nodes.get(focusModel)!.node;
        const requestId = `m${++artSeq.current}`;
        modelWait.current = {
          requestId,
          done: (key, at) => {
            if (spotPen) {
              if (!at) return;
              const props = (n.props ?? {}) as Record<string, unknown>;
              const spots = (props.spots as Spot3d[] | undefined) ?? [];
              if (spots.length < 12) void change(say("نقطة على المجسّم|A point on the model|נקודה על המודל"), [{ op: "setProps", nodeId: n.id, props: { ...props, spots: [...spots, { id: `p${Date.now().toString(36)}`, at }] } }]);
              return;
            }
            const info = key ? modelInfo?.parts.find((x) => x.key === key) : undefined;
            setFocus((f) => (f && f.id === n.id ? { ...f, part: key ? { id: key, label: info?.label || key, kind: "mesh", depth: 0 } : null } : f));
          },
        };
        if (selected !== n.id) select(n.id);
        send({ type: "modelPick", requestId, nodeId: n.id, x: (p.x - pan.x) / zoom, y: (p.y - pan.y) / zoom });
        return;
      }
      else if (fb && focusArt && index) {
        // Inside an open drawing a click picks its shape (the frame knows which is under the point).
        const art = focusArt;
        const requestId = `art${++artSeq.current}`;
        artPick.current = {
          requestId,
          done: (pid) => {
            const n = index.nodes.get(art)?.node;
            const fp = pid && n ? focusParts(n, index).find((x) => x.id === pid) ?? null : null;
            setFocus((f) => (f && f.id === art ? { ...f, part: fp } : f));
          },
        };
        if (selected !== art) select(art);
        send({ type: "artPick", requestId, nodeId: art, x: (p.x - pan.x) / zoom, y: (p.y - pan.y) / zoom });
        return;
      }
    }
    (e.target as Element).setPointerCapture?.(e.pointerId);
    // Pan mode with no word from Space for a while (a held key repeats): its key-up was missed, and it is over.
    const panOn = panMode && performance.now() - spaceAt.current < 1500;
    if (panMode && !panOn) setPanMode(false);
    const panning = e.button === 1 || panOn || !inFrame(p);
    const touch = e.pointerType === "touch";
    // Dragging a selected element (or from inside it) moves it, and the others selected with it; sections move in the layers. With Shift a box is drawn instead.
    const movable = (x: string | null) => Boolean(x && isFree(nodeOf(x)?.type) && !["section", "cell", "columns", "page"].includes(nodeOf(x)?.type ?? "") && !lockedIn.has(x) && (directGeometrySafe(x) || canvasMode === "flow" && !placedOn(nodeOf(x)!, screen)));
    const hit = !panning && !e.shiftKey && e.button === 0 ? pickAt(grid.near(p), p) : null;
    const hitPath = hit && index ? pathTo(index, hit.id, up) : [];
    // Pressed on an inner part (a label, a quote, a picture inside a widget): its object is what moves.
    const hitNode = [...hitPath].reverse().find((x) => index?.nodes.has(x)) ?? null;
    // A selected inner part pressed on moves itself (below), not its object; unless it is only a wrapper drawn as
    // its object (a menu's list of links fills the menu): then the object moves, and the links stay in their menu.
    const partOwner = selExtra?.kind === "detail" && selected && index ? [...pathTo(index, selected, up)].reverse().find((x) => index.nodes.has(x)) ?? null : null;
    const partBox = selExtra?.kind === "detail" ? shapeOf(selected)?.box : undefined, ownerBox = partOwner ? shapeOf(partOwner)?.box : undefined;
    const wrapper = Boolean(partBox && ownerBox && sameBox(partBox, ownerBox));
    const onOwnPart = selExtra?.kind === "detail" && !wrapper && Boolean(selected && hitPath.includes(selected));
    let grab = onOwnPart ? null : movable(selected) && selected && hitPath.includes(selected) ? selected : chosen.length > 1 ? chosen.find((c) => movable(c) && hitPath.includes(c)) ?? null : !touch && hitNode && movable(hitNode) ? hitNode : null;
    // What's inside another selected element goes with it.
    let group = grab && chosen.length > 1 && chosen.includes(grab) && index ? loose.filter((x) => movable(x) && !loose.some((y) => y !== x && pathTo(index, x, up).includes(y))) : grab ? [grab] : [];
    let free=grab?freeDragOf(grab,group):undefined;
    const analytic=grab&&free?analyticDragOf(grab,free.ids,p):undefined;
    // Only movable by its measured plane, and that isn't there (yet): this press doesn't move it, but it is still a
    // click (it picks, a second click goes inside) and never just nothing (it used to be swallowed whole).
    if (free && free.ids.some(needsPlaneMove) && !analytic) { grab = null; group = []; free = undefined; }
    const starts = new Map(group.map((x) => [x, shapeOf(x)?.box] as const).filter((v): v is [string, Box] => Boolean(v[1])));
    if (grab && !chosen.includes(grab)) select(grab);
    if (grab && motionLive) { setMotionLive(false); send({ type: "motionLive", on: false }); }
    let partMove: PartMove | undefined;
    if (!grab && !panning && !e.shiftKey && selected && hitPath.includes(selected) && lookTarget && selExtra?.kind === "detail" && styleState === "normal") {
      const measured = layout?.items.find(item => item.kind === "detail" && item.owner === selExtra.owner && item.key === selExtra.key);
      // A part of a theme library piece moves by a place of its own (the shop's css.ts libPlace) that adds to whatever
      // the piece does with it: it moves even when it is turned in 3D or still coming in, and where what holds it
      // couldn't be measured it moves by the pointer's own steps.
      const inPiece = index?.nodes.get(selExtra.owner.slice(2))?.node.type === "lib";
      const parent = measured?.kind === "detail" ? measured.geometry?.parentPlane ?? (inPiece ? FLAT_PLANE : undefined) : undefined;
      if (parent && measured?.kind === "detail" && (measured.geometry?.partMoveSafe || inPiece) && !shownLook(lookSel!, screen, "layer") && inverse3(parent.matrix)) {
        const vars = Object.assign({}, ...["rotateX", "rotateY", "rotateZ", "scale", "perspective"].map(key => {
          const value = shownLook(lookSel!, screen, key); return typeof value === "number" ? previewOf(key, value) : {};
        }));
        partMove = { vars, inlineBox: measured.geometry?.inline, target: lookTarget.target, kind: lookTarget.kind, parent, start: { x: Number(shownLook(lookSel!, screen, "moveX") ?? 0), y: Number(shownLook(lookSel!, screen, "moveY") ?? 0) }, screen, style: { ...((lookSel?.style?.[screen] ?? {}) as Record<string, unknown>) } };
        if (motionLive) { setMotionLive(false); send({ type: "motionLive", on: false }); }
      }
    }
    down.current = { pointerId: e.pointerId, before: selected, p, pan, panning, touch, moved: false, y: p.y, grab, group, starts, free,analytic, partMove, scroll: layout ? { ...layout.scroll } : undefined, panAt: { ...pan } };
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    const d = down.current;
    if (d && d.pointerId !== e.pointerId) return;
    down.current = null;
    lastPress.current = { moved: Boolean(d?.moved), at: performance.now(), p: d ? local(e) : null };
    if (d?.partMove && d.moved) {
      const offset = movePart(d, local(e));
      if (offset) void run(tr("المكان", "Place"), [{ op: "setLookStyle", target: d.partMove.target, kind: d.partMove.kind, screen: d.partMove.screen, style: { ...d.partMove.style, ...(d.partMove.inlineBox ? { inlineBox: true } : {}), moveX: offset.x, moveY: offset.y } }]).finally(() => send({ type: "previewLook", target: d.partMove!.target, vars: null }));
      else send({ type: "previewLook", target: d.partMove.target, vars: null });
      return;
    }
    if (marquee) {
      const picked = index ? inBox(boxOf(marquee.a, marquee.b), shapes, index, (x) => lockedIn.has(x)) : [];
      setMarquee(null);
      if (picked.length) {
        setSelected(picked[picked.length - 1]);
        setMore(e.shiftKey ? [...new Set([...chosen, ...picked.slice(0, -1)])] : picked.slice(0, -1));
      }
      return;
    }
    setGuides([]);
    if (d?.grab && d.moved) {
      // Returning to the original pointer position cancels the gesture. Taking a
      // flow child out can shift siblings under that point; don't reparent into
      // one of those siblings on a zero-distance release.
      if (d.free && Math.hypot(local(e).x - d.p.x, local(e).y - d.p.y) < 0.5) {
        unpreview(d);
        clearGeometry();
        setDrop(null); setPlacing(null); setDragView(null);
        return;
      }
      if (d.free) moveFree(d, local(e), e);
      const n = nodeOf(d.grab);
      const t = d.free ? null : (n ? dropAt(local(e), n, d.group) : null) ?? drop;
      setDrop(null);
      setPlacing(null);
      setDragView(null);
      // Alt as it's let go leaves the original where it was and puts a copy there.
      if (d.free) dropFree(d, e.altKey);
      else if (t) dropFlow(d, t, e.altKey);
      setGuides([]);
      return;
    }
    if (!d || d.moved || !index) return;
    const p = local(e);
    if (!inFrame(p)) return;
    const alt = e.altKey, shift = e.shiftKey, deepest = e.ctrlKey || e.metaKey;
    // The object first, inside it on a second click, the deepest with Ctrl/⌘ (clickPick).
    const before = d.before ?? null;
    pickPoint(p, ids => {
      const target = clickPick(ids, alt ? selected : before, { deep: deepSelection, deepest, cycle: alt, isPart: (x) => x.startsWith("detail:"), pathOf: (x) => pathTo(index, x, up), boxOf: (x) => shapeOf(x)?.box, through: (x) => index.nodes.get(x)?.node.type === "lib" }) ?? index.root;
      if (shift && target && isFree(index.nodes.get(target)?.node.type)) return toggleChosen(target);
      select(target);
    });
  };

  // Two fingers on the canvas zoom it and move it (phone.ts pinchStep). The first finger's press is given up as
  // the second comes down, and nothing is picked when they lift.
  const fingers = useRef(new Map<number, Pt>());
  const pinching = useRef(false);
  const viewNow = useRef({ zoom, pan });
  viewNow.current = { zoom, pan };
  const fingerDown = (e: ReactPointerEvent) => {
    if (e.pointerType === "touch") {
      // The first finger down starts afresh: a lift that never arrived can't leave the canvas thinking it is held.
      if (e.isPrimary) { fingers.current.clear(); pinching.current = false; }
      fingers.current.set(e.pointerId, local(e));
      if (fingers.current.size >= 2) {
        if (!pinching.current) {
          pinching.current = true;
          pointSelection.current.cancel();
          cancelAnimationFrame(glide.current);
          homeView.current = null;
          if (down.current) cancelDrag();
        }
        return;
      }
    }
    onPointerDown(e);
  };
  const fingerMove = (e: ReactPointerEvent) => {
    if (e.pointerType === "touch" && fingers.current.has(e.pointerId)) {
      const ids = [...fingers.current.keys()].slice(0, 2);
      if (pinching.current && ids.length === 2 && ids.includes(e.pointerId)) {
        const was = [fingers.current.get(ids[0])!, fingers.current.get(ids[1])!] as const;
        fingers.current.set(e.pointerId, local(e));
        const step = pinchStep(was, [fingers.current.get(ids[0])!, fingers.current.get(ids[1])!]);
        const v = viewNow.current;
        const next = zoomAround({ x: v.pan.x + step.move.x, y: v.pan.y + step.move.y }, v.zoom, step.at, v.zoom * step.scale);
        // Two moves can come between two draws (one a finger): each starts from the last one's view.
        viewNow.current = next;
        setZoom(next.zoom);
        setPan(next.pan);
        return;
      }
      fingers.current.set(e.pointerId, local(e));
      // One finger left of the two: it does nothing more until it lifts.
      if (pinching.current) return;
    }
    onPointerMove(e);
  };
  /** A finger lifted (or lost): true when it was part of a pinch, which ends when the last one lifts. */
  const fingerGone = (e: ReactPointerEvent) => {
    if (e.pointerType !== "touch") return false;
    fingers.current.delete(e.pointerId);
    if (!pinching.current) return false;
    if (!fingers.current.size) pinching.current = false;
    return true;
  };

  // Ctrl/⌘ + wheel zooms around the cursor; the wheel alone scrolls the shop (or moves the canvas outside the frame).
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      pointSelection.current.cancel();
      cancelAnimationFrame(glide.current);
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const p = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (e.ctrlKey || e.metaKey) {
        const next = zoomAround(pan, zoom, p, zoom * Math.exp(-e.deltaY * 0.0015));
        homeView.current = null;
        setZoom(next.zoom);
        setPan(next.pan);
      } else if (p.x >= pan.x && p.x <= pan.x + dev.w * zoom && p.y >= pan.y && p.y <= pan.y + dev.h * zoom) {
        // The page scrolls; where it ends, the canvas moves until the frame's hidden edge shows (canvasWheel.ts).
        const step = wheelOver({ x: e.deltaX, y: e.deltaY }, { zoom, pan }, { w: dev.w, h: dev.h }, canvas, layout);
        if (step.scroll.x || step.scroll.y) send({ type: "scrollBy", dx: step.scroll.x, dy: step.scroll.y });
        if (step.pan.x || step.pan.y) setPan({ x: pan.x + step.pan.x, y: pan.y + step.pan.y });
      } else setPan({ x: pan.x - e.deltaX, y: pan.y - e.deltaY });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [pan, zoom, dev.w, dev.h, send, canvas, layout]);

  /* --------------------------------------------------------- keyboard */

  const zoomBy = useCallback(
    (k: number) => {
      pointSelection.current.cancel();
      cancelAnimationFrame(glide.current);
      homeView.current = null;
      const next = zoomAround(pan, zoom, { x: canvas.w / 2, y: canvas.h / 2 }, zoom * k);
      setZoom(next.zoom);
      setPan(next.pan);
    },
    [pan, zoom, canvas.w, canvas.h],
  );
  /** Glides the canvas to a view (focus mode's way in and out, zoom to selection). */
  const glideTo = (to: View, ms = 380) => {
    cancelAnimationFrame(glide.current);
    const from = { zoom, pan };
    if (sameView(from, to) || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setZoom(to.zoom);
      setPan(to.pan);
      return;
    }
    const t0 = performance.now();
    const step = (now: number) => {
      const v = viewAt(from, to, (now - t0) / ms);
      // Drawn at once: a press that comes between two steps meets the canvas as it shows (never a step behind,
      // which would give the press up when that step's zoom arrived after it).
      flushSync(() => {
        setZoom(v.zoom);
        setPan(v.pan);
      });
      if (now - t0 < ms) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  };
  const zoomToSelected = () => {
    pointSelection.current.cancel();
    const s = shapeOf(selected);
    if (!s || !canvas.w) return;
    glideTo(focusView(s.box, { zoom, pan }, canvas, 0.6, 0));
  };
  /**
   * The view comes to a part of the page, the whole of it in the free part of the canvas (after an element was
   * dragged into it): once it has been measured again and rests, and not under a new press.
   */
  const frameOnPart = (sid: string) => {
    let tries = 0;
    let seen: Box | null = null;
    const again = (ms: number) => { if (++tries < 30) window.setTimeout(run, ms); };
    const run = () => {
      const v = besideNow.current;
      const s = v.shapes.find((x) => x.id === sid);
      const still = Boolean(s && seen && Math.abs(seen.x - s.box.x) < 0.5 && Math.abs(seen.y - s.box.y) < 0.5 && Math.abs(seen.w - s.box.w) < 0.5 && Math.abs(seen.h - s.box.h) < 0.5);
      seen = s?.box ?? null;
      if (down.current || v.writing) return;
      if (!s || !still) return again(120);
      // Out of the free part of the canvas, or far too small or too big on it: the part is framed. Already in
      // sight: the view still comes closer when the part is small on the screen (never further away).
      const box = visiblePart(s.box, v.frameBox)?.box ?? s.box, view = { zoom: v.zoom, pan: v.pan };
      let to = frameFor(box, view, v.canvas, sideOf(v.group), { maxZoom: 1.5, fit: true });
      if (!to) {
        const nearer = frameFor(box, view, v.canvas, sideOf(v.group), { maxZoom: 1.5, fit: true, always: true });
        to = nearer && nearer.zoom >= v.zoom * 1.15 ? nearer : null;
      }
      if (!to) return;
      // A part already in sight is never made smaller to frame it whole (a header is wider than the canvas's free
      // part: dropping a search into it made the whole page jump away from where the owner was working).
      const seenW = Math.min(s.box.x + s.box.w, v.canvas.w) - Math.max(s.box.x, 0), seenH = Math.min(s.box.y + s.box.h, v.canvas.h) - Math.max(s.box.y, 0);
      const inSight = seenW > 0 && seenH > 0 && seenW * seenH >= 0.3 * Math.min(s.box.w * s.box.h, v.canvas.w * v.canvas.h);
      if (inSight && to.zoom < v.zoom - 1e-3) return;
      // A view of its own choosing: the next pick doesn't glide "back" to where the drag began.
      homeView.current = null;
      v.glide(to);
    };
    window.setTimeout(run, 200);
  };
  /** Opens an element on its own (focus mode): the canvas glides to it, the rest dims, its own editor opens. */
  const openFocus = (sid: string | null) => {
    const n = sid ? index?.nodes.get(sid)?.node : undefined;
    const s = shapeOf(sid);
    if (!sid || !s || !canvas.w || s.box.w < 1 || s.box.h < 1) return false;
    // An old section, a store scene, a saved block or a part inside one has no editor of its own: it still opens
    // on its own (zoomed to, the rest dimmed), with its usual settings beside it.
    const lite = !n || !canFocus(n) || !isFree(n.type);
    pointSelection.current.cancel();
    select(sid);
    setFocus((f) => ({ id: sid, part: null, back: f?.back ?? { zoom, pan }, ...(lite ? { lite: true } : {}) }));
    // Beside the element: it comes to the part of the canvas the floating inspector leaves free.
    // On a phone with a sheet open (the element is usually opened from its tools there), it comes to the part of the
    // canvas the sheet leaves, not to the middle of the whole canvas, half of which the sheet covers.
    const room = phone && sheet ? { ...canvas, h: Math.max(160, phoneSheetTop(window.innerHeight) - (canvasRef.current?.getBoundingClientRect().top ?? 0)) } : canvas;
    const to = beside ? frameFor(visiblePart(s.box, frameBox)?.box ?? s.box, { zoom, pan }, canvas, sideOf(inspGroup), { maxZoom: 4, fit: true }) : focusView(s.box, { zoom, pan }, room);
    if (to) glideTo(to);
    return true;
  };
  const closeFocus = () => {
    if (!focus) return;
    setFocus(null);
    setFocusAll(false);
    glideTo(focus.back);
  };

  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const onDown = (e: KeyboardEvent) => {
      // The editor's one search (ر5), from anywhere in it, written in or not (K wherever the keyboard's language has it).
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === "k" || e.code === "KeyK")) {
        e.preventDefault();
        setCmdOpen((o) => !o);
        return;
      }
      // In focus mode Esc still steps out after a choice in a list or a tick (nothing is being written there).
      const picked = e.key === "Escape" && focus && (e.target instanceof HTMLSelectElement || (e.target instanceof HTMLInputElement && ["checkbox", "radio", "range", "color", "button"].includes(e.target.type)));
      if (picked) (e.target as HTMLElement).blur();
      if ((typing(e.target) && !picked) || !index) return;
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "z" || e.key.toLowerCase() === "y")) {
        e.preventDefault();
        if (e.key.toLowerCase() === "y" || e.shiftKey) void redoLast();
        else void undoLast();
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        setKeysOpen((o) => !o);
        return;
      }
      if (e.key === "Escape" && keysOpen) {
        setKeysOpen(false);
        return;
      }
      // Space by itself moves the canvas. With Win, Ctrl or Alt it is the system's (the keyboard's language, a
      // window's menu): the page never hears that key come up again, and pan mode would stay on.
      if (e.key === " " && !e.metaKey && !e.ctrlKey && !e.altKey) {
        spaceAt.current = performance.now();
        setPanMode(true);
        e.preventDefault();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && ["=", "+", "-", "0", "1"].includes(e.key)) {
        e.preventDefault();
        if (e.key === "0") fit();
        else if (e.key === "1") zoomBy(1 / zoom);
        else zoomBy(e.key === "-" ? 1 / 1.25 : 1.25);
        return;
      }
      // Delete takes the selected elements out (asking first), Ctrl/⌘+D copies them.
      if ((e.key === "Delete" || e.key === "Backspace") && loose.length) {
        e.preventDefault();
        if (loose.length > 1) setAsking({ kind: "deleteMany", ids: loose });
        else setAsking({ kind: "delete", nodeId: loose[0], name: label(loose[0]), tree: true });
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === "d" && loose.length) {
        e.preventDefault();
        duplicateChosen();
        return;
      }
      // The clipboard: elements (Ctrl+C/X/V) and looks (Ctrl+Alt+C/V); grouping (Ctrl+G, Shift to undo it); all beside it (Ctrl+A).
      if (mod && e.altKey && (k === "c" || k === "v")) {
        e.preventDefault();
        if (k === "c") copyLookOf();
        else pasteLook();
        return;
      }
      if (mod && (k === "c" || k === "x") && chosen.length) {
        e.preventDefault();
        if (k === "c") copyChosen();
        else cutChosen();
        return;
      }
      if (mod && k === "v") {
        e.preventDefault();
        pasteHere();
        return;
      }
      if (mod && k === "g") {
        e.preventDefault();
        if (e.shiftKey) ungroupSelected();
        else groupChosen();
        return;
      }
      if (mod && k === "a" && selected) {
        e.preventDefault();
        selectBeside();
        return;
      }
      if (e.key === "Escape") {
        pointSelection.current.cancel();
        if ((down.current?.grab || down.current?.partMove) && down.current.moved) return cancelDrag();
        if (themeOpen) return setThemeOpen(false);
        if (more.length) return setMore([]);
        // Focus mode: the part goes first, then what's chosen inside, then the mode itself.
        if (focus) {
          if (focus.part) return setFocus({ ...focus, part: null });
          if (selected !== focus.id) return select(focus.id);
          return closeFocus();
        }
        setSelected((s) => outOf(s));
        return;
      }
      if (!mod && k === "f" && selected && !focus && !e.altKey && !e.shiftKey) {
        if (openFocus(selected)) e.preventDefault();
        return;
      }
      if (e.key === "Enter" && selected) {
        if (startText(selected)) return e.preventDefault();
        const first = index.nodes.get(selected)?.children[0] ?? shapes.find(s => s.parentId === selected)?.id;
        if (first) select(first, true);
        return;
      }
      if (e.key === "Alt") {
        e.preventDefault();
        setAltHeld(true);
        return;
      }
      if (e.altKey && e.key.startsWith("Arrow") && chosen.length) {
        // (Alt+Left would also go back a page in the browser.)
        e.preventDefault();
        const d = nudgeOf(e.key, e.shiftKey);
        if (d) nudgeBy(d);
        return;
      }
      if (e.key.startsWith("Arrow") && selected) {
        e.preventDefault();
        held.current.add(e.key);
        const h = held.current;
        const v = { x: (h.has("ArrowRight") ? 1 : 0) - (h.has("ArrowLeft") ? 1 : 0), y: (h.has("ArrowDown") ? 1 : 0) - (h.has("ArrowUp") ? 1 : 0) };
        const dir = v.x && v.y ? { x: v.x * Math.SQRT1_2, y: v.y * Math.SQRT1_2 } : v.x > 0 ? DIRECTIONS.right : v.x < 0 ? DIRECTIONS.left : v.y > 0 ? DIRECTIONS.down : DIRECTIONS.up;
        const from = shapeOf(selected);
        const next = from ? queenStep(from, shapes.filter((s) => s.id !== index.root), dir, { related: isRelated(index, up) }) : null;
        if (next) select(next.id, true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === " ") setPanMode(false);
      if (e.key === "Alt") setAltHeld(false);
      held.current.delete(e.key);
    };
    // Leaving the window with Alt or Space down (Alt+Tab, the language switcher) never sends its key up.
    const onBlur = () => { setAltHeld(false); setPanMode(false); };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  });

  // A drawing open in focus mode: the frame measures its shapes (again whenever the page is measured).
  const focusArt = focus && index?.nodes.get(focus.id)?.node.type === "svg" ? focus.id : null;
  useEffect(() => {
    if (!focusArt) {
      setArtInfo(null);
      return;
    }
    send({ type: "artParts", nodeId: focusArt });
  }, [focusArt, layout, send]);

  // A 3D model open in focus mode: the frame reads its parts (again as the page is measured, and while its file loads).
  const focusModel = focus && index?.nodes.get(focus.id)?.node.type === "model3d" ? focus.id : null;
  useEffect(() => {
    if (!focusModel) {
      setModelInfo(null);
      return;
    }
    send({ type: "modelParts", nodeId: focusModel });
  }, [focusModel, layout, send]);
  useEffect(() => {
    if (!focusModel || (modelInfo?.nodeId === focusModel && modelInfo.ready)) return;
    const t = window.setTimeout(() => send({ type: "modelParts", nodeId: focusModel }), 900);
    return () => window.clearTimeout(t);
  }, [focusModel, modelInfo, send]);

  // A picture open in focus mode: the frame tells its own size (again when the page is measured anew).
  const focusImage = focus && index?.nodes.get(focus.id)?.node.type === "image" ? focus.id : null;
  useEffect(() => {
    if (focusImage) send({ type: "imageInfo", nodeId: focusImage });
  }, [focusImage, frameKey, send]);

  // Focus mode ends when its element is gone (deleted, undone) or the screen changes (the view is fitted again).
  useEffect(() => {
    if (focus && index && !index.nodes.has(focus.id) && !(focus.lite && shapes.some((x) => x.id === focus.id))) setFocus(null);
  }, [focus, index, shapes]);
  useEffect(() => {
    setFocus(null);
    setFocusAll(false);
  }, [device]);

  // The layers list follows what's selected on the page.
  useEffect(() => {
    if (!selected) return;
    document.querySelectorAll(`[data-testid="studio-layer"][data-node="${CSS.escape(selected)}"]`).forEach((el) => el.scrollIntoView({ block: "nearest" }));
  }, [selected]);

  /* ------------------------------------------------- the inspector beside what's selected */
  const besideShape = beside && selected && index && selected !== index.root ? shapeOf(selected) : null;
  const canvasRect = beside ? canvasRef.current?.getBoundingClientRect() : undefined;
  const besidePlaced = beside && canvasRect && canvasRect.width > 0
    ? besidePlace(besideShape ? (visiblePart(besideShape.box, frameBox)?.box ?? besideShape.box) : null, { x: canvasRect.left, y: canvasRect.top, w: canvasRect.width, h: canvasRect.height }, besideShape && inspGroups.length ? sideOf(inspGroup) : "right")
    : null;
  // Nothing selected: the panel waits behind its button. Something being dragged (moved, dropped in, a box drawn):
  // the strips and the panel get out of the way, so where it goes shows.
  const besideIdle = beside && !selected;
  // No strips of tabs beside it (nothing selected, the page itself, or something with no sections of settings):
  // the panel has a button of its own to show and hide it.
  const besideLone = beside && !(besideShape && inspGroups.length);
  const besideShown = besideIdle ? idleOpen : inspOpen;
  const besideToggle = () => (besideIdle ? setIdleOpen((v) => !v) : setInspOpen((v) => !v));
  const dragBusy = Boolean(placing || drop || dragView || marquee);
  // What a late timer needs as it is now (the view, the shapes), not as it was when the selection changed.
  const besideNow = useRef({ zoom, pan, canvas, shapes, frameBox, group: inspGroup, glide: glideTo, writing: Boolean(editing) });
  besideNow.current = { zoom, pan, canvas, shapes, frameBox, group: inspGroup, glide: glideTo, writing: Boolean(editing) };
  const besideSide = sideOf(inspGroup);
  // A newly picked element comes closer where the panel leaves room, when it's small or under the panel (frameFor:
  // the page is never made smaller for a pick, and moves as little as it can). Not while it's being dragged or
  // written in, not between the clicks of a double click, not while the page is still scrolling to it, and not in
  // focus mode, which has its own way in. With nothing selected the canvas goes back to where it was.
  useEffect(() => {
    if (!beside) return;
    // Anything newly picked shows its settings again (the panel may have been closed for the last one).
    if (selected) setInspOpen(true);
    if (!selected || selected === index?.root) {
      if (homeView.current && !focus) { besideNow.current.glide(homeView.current); homeView.current = null; }
      return;
    }
    if (focus) return;
    const at = performance.now();
    let tries = 0;
    let timer = 0;
    let seen: Box | null = null;
    const again = (ms: number) => { if (++tries < 24) timer = window.setTimeout(run, ms); };
    const run = () => {
      const v = besideNow.current;
      const s = v.shapes.find((x) => x.id === selected);
      // Still on its way (the page is scrolling to it, or it has just been measured): wait until it rests.
      const still = Boolean(s && seen && Math.abs(seen.x - s.box.x) < 0.5 && Math.abs(seen.y - s.box.y) < 0.5 && Math.abs(seen.w - s.box.w) < 0.5 && Math.abs(seen.h - s.box.h) < 0.5);
      seen = s?.box ?? null;
      // The view stays still under a press, and for a moment after one: a second click or a double click lands
      // where the first one did.
      if (down.current) return again(150);
      const rest = performance.now() - lastPress.current.at;
      if (rest < PICK_REST) return again(PICK_REST - rest + 10);
      if (lastPress.current.moved && lastPress.current.at >= at - 60) return;
      if (v.writing) return;
      if (!s) return again(150);
      if (!still) return again(90);
      // Picked with the pointer: the zoom keeps that point still.
      const anchor = lastPress.current.p && !lastPress.current.moved && performance.now() - lastPress.current.at < 2000 ? lastPress.current.p : null;
      const to = frameFor(visiblePart(s.box, v.frameBox)?.box ?? s.box, { zoom: v.zoom, pan: v.pan }, v.canvas, sideOf(v.group), { anchor, home: homeView.current });
      if (!to) return;
      if (homeView.current && sameView(to, homeView.current)) homeView.current = null;
      else if (!homeView.current) homeView.current = { zoom: v.zoom, pan: v.pan };
      v.glide(to);
    };
    timer = window.setTimeout(run, 160);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, beside, besideSide]);

  /* ----------------------------------------------------------- drawing */

  /** An inner object's kind by name: a box inside a widget is a box, never a "section". */
  const detailKind = (kind: PagesAPI.LookKind, drawing?: "canvas" | "svg") => (drawing === "canvas" ? tr("رسم متحرك", "Live drawing") : drawing === "svg" ? tr("رسمة", "Drawing") : kind === "box" ? tr("صندوق", "Box") : typeLabel(kind));
  const label = (sid: string) => {
    const x = extras.get(sid);
    if (x?.kind === "region") return x.region === "header" ? tr("الهيدر", "Header") : tr("الفوتر", "Footer");
    if (x?.kind === "block" || sid.startsWith("block:")) return `${tr("مشهد", "Scene")} · ${BLOCK_LABEL[x?.kind === "block" ? x.block : sid.slice(6)]?.() ?? sid}`;
    if (x?.kind === "part") return x.count > 1 ? `${partLabel(x.name)} ${x.n + 1}` : partLabel(x.name);
    // A part of a theme library piece says the words it shows or draws (its "Box · …" said nothing of a canvas).
    if (x?.kind === "detail") {
      const said = x.label ?? (x.words?.length ? x.words.map((w) => w.shown).join(" · ").slice(0, 40) : undefined);
      return x.name ? partLabel(x.name) : said ? `${detailKind(x.lookKind, x.tag)} · ${said}` : detailKind(x.lookKind, x.tag);
    }
    if (x?.kind === "auto") return x.label ? `${tagLabel(x.tag)} · ${x.label.length > 30 ? `${x.label.slice(0, 30)}…` : x.label}` : tagLabel(x.tag);
    if (x?.kind === "slot" || sid.startsWith("slot:")) {
      const path = x?.kind === "slot" ? x.path : sid.split(":").slice(2).join(":");
      const v = x?.kind === "slot" && x.edit !== "media" ? fieldValue(sectionOf(x.sectionId), wordLang(path) ? main : shopLang, main, parsePath(path)) : null;
      const name = fieldLabel(path);
      return typeof v === "string" && v ? `${name} · ${v.length > 30 ? `${v.slice(0, 30)}…` : v}` : name;
    }
    const n = index?.nodes.get(sid)?.node;
    if (!n) return "";
    if (n.type === "roseBlock") return `${tr("مشهد", "Scene")} · ${BLOCK_LABEL[String(n.props.block)]?.() ?? n.props.block}`;
    if (n.type === "cell" && index) return nodeTitle(index, sid);
    const name = nodeName(n, n.type === "legacy" ? sectionTypes.get(String(n.props.sectionId)) : undefined);
    return n.type === "page" || name === typeLabel(n.type) ? typeLabel(n.type) : `${typeLabel(n.type)} · ${name}`;
  };
  const outline = (sid: string | null, kind: "hover" | "selected" | "parent") => {
    const s = shapeOf(sid);
    if (!s || sid === index?.root) return null;
    // Only what shows of it: a scene many screens tall keeps its label and edges in sight.
    const seen = visiblePart(s.box, frameBox);
    if (!seen) return null;
    const style = { left: seen.box.x - frameBox.x, top: seen.box.y - frameBox.y, width: seen.box.w, height: seen.box.h };
    // Turned, skewed or tipped: its real outline is drawn, and the box around it only hinted.
    const quad = kind !== "parent" && s.outline && !outlineIsBox(s.outline, s.box) ? s.outline : null;
    // Tiny on screen: a ring around it, so what's selected (or about to be) can be seen. Thin and long (a line of
    // small words across a library piece, a rule): a pill hugging it, not a circle as wide as it is (that one
    // covered the whole piece and its name went off the side).
    const tiny = kind !== "parent" && Math.min(s.box.w, s.box.h) < TINY_SEEN;
    const round = Math.max(s.box.w, s.box.h) <= 64;
    const ringW = (round ? Math.max(s.box.w, s.box.h) : Math.max(s.box.w, TINY_SEEN)) + 14;
    const ringH = (round ? Math.max(s.box.w, s.box.h) : Math.max(s.box.h, TINY_SEEN)) + 14;
    const cls = quad
      ? (kind === "selected" ? "border border-dashed border-accent-400/40" : "border border-dashed border-accent-300/30")
      : kind === "selected" ? "border-2 border-accent-400 bg-accent-400/6" : kind === "hover" ? "border border-dashed border-accent-300/90" : "border border-accent-400/35";
    // Where it goes on past the frame, its side is dashed.
    const cut = { borderTopStyle: seen.above ? "dashed" : undefined, borderBottomStyle: seen.below ? "dashed" : undefined } as const;
    return (
      <Fragment key={`${kind}-${sid}`}>
      {quad ? (
        <svg className={`pointer-events-none absolute overflow-visible ${kind === "selected" ? "text-accent-400" : "text-accent-300"}`} style={{ left: 0, top: 0, width: 1, height: 1 }} aria-hidden="true" data-testid={`studio-${kind}-quad`}>
          <polygon points={quad.map((pt) => `${pt.x - frameBox.x},${pt.y - frameBox.y}`).join(" ")} fill="currentColor" fillOpacity={kind === "selected" ? 0.06 : 0} stroke="currentColor" strokeWidth={kind === "selected" ? 2 : 1} strokeDasharray={kind === "selected" ? undefined : "4 3"} strokeLinejoin="round" />
        </svg>
      ) : null}
      {tiny ? <div className={`pointer-events-none absolute rounded-full ${kind === "selected" ? "border-2 border-accent-400/80 bg-accent-400/8" : "border border-dashed border-accent-300/80"}`} style={{ left: s.box.x + s.box.w / 2 - frameBox.x - ringW / 2, top: s.box.y + s.box.h / 2 - frameBox.y - ringH / 2, width: ringW, height: ringH }} data-testid={`studio-${kind}-ring`} data-pill={round ? undefined : "1"} /> : null}
      <div className={`pointer-events-none absolute ${cls}`} style={{ ...style, ...cut }} data-testid={`studio-${kind}`} data-cut={seen.above || seen.below ? "1" : undefined} data-quad={quad ? "1" : undefined}>
        {kind !== "parent" ? (
          // Above the box; inside it when the box touches the top of the frame (or goes on above it).
          // A tiny one's name stands beside its ring, clear of its handles and its turning knob.
          <span className={`absolute inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] ${tiny && round ? "inset-s-full top-1/2 ms-5 -translate-y-1/2" : `inset-s-0 ${style.top < 24 || seen.above ? "top-0" : "-top-6"}`} ${kind === "selected" ? "bg-accent-500 text-white" : "bg-surface-900/90 text-white/85"}`} data-testid={`studio-${kind}-name`}>
            {seen.above ? <span aria-hidden="true">↑</span> : null}
            <span>{label(sid!)}</span>
            {/* Its own size: along its real sides when it's turned, not the box around it. */}
            {kind === "selected" ? <span className="opacity-75" dir="ltr" data-testid="studio-selected-size">{quad && quad.length === 4 ? `${Math.round(Math.hypot(quad[1].x - quad[0].x, quad[1].y - quad[0].y) / zoom)}×${Math.round(Math.hypot(quad[3].x - quad[0].x, quad[3].y - quad[0].y) / zoom)}` : `${Math.round(s.box.w / zoom)}×${Math.round(s.box.h / zoom)}`}</span> : null}
          </span>
        ) : null}
        {kind === "selected" && seen.below ? <span className="absolute bottom-1 inset-s-1/2 -translate-x-1/2 rounded-full bg-accent-500 px-1.5 text-[11px] text-white" aria-hidden="true">↓</span> : null}
      </div>
      </Fragment>
    );
  };

  const selPath = index ? pathTo(index, selected, up) : [];
  /** A step of the path above what's selected, by its kind. */
  const crumb = (pid: string) => {
    const n = index?.nodes.get(pid)?.node;
    if (n) return n.type === "roseBlock" ? tr("مشهد", "Scene") : typeLabel(n.type);
    const x = extras.get(pid);
    if (x?.kind === "part") return partLabel(x.name);
    if (x?.kind === "detail") return x.name ? partLabel(x.name) : detailKind(x.lookKind, x.tag);
    if (x?.kind === "auto") return tagLabel(x.tag);
    if (x?.kind === "slot") return x.edit === "media" ? (x.media === "video" ? typeLabel("video") : typeLabel("image")) : x.link ? typeLabel("button") : typeLabel("text");
    return pid.startsWith("block:") ? tr("مشهد", "Scene") : typeLabel("text");
  };
  const parentOf = (sid: string | null) => (sid && index ? pathTo(index, sid, up).slice(-2, -1)[0] ?? null : null);
  /**
   * One step out (Escape): what holds it, past inner parts that only wrap it or are drawn as what holds them (a
   * menu's list item around its link, its list filling the menu): from a link Escape is the menu at once.
   */
  const outOf = (sid: string | null) => {
    const from = shapeOf(sid)?.box;
    let at = parentOf(sid);
    while (at?.startsWith("detail:")) {
      const box = shapeOf(at)?.box, above = parentOf(at), aboveBox = shapeOf(above)?.box;
      if (!box || !(from && sameBox(box, from) || aboveBox && sameBox(box, aboveBox))) break;
      at = above;
    }
    return at;
  };
  const selNode = selected ? index?.nodes.get(selected) : undefined;
  const selShape = shapeOf(selected);
  const selExtra = selected ? extras.get(selected) : undefined;
  const selectedRegion = selExtra?.kind === "region" ? selExtra.region : selExtra?.kind === "detail" && /^r:(header|footer)$/.test(selExtra.owner) ? selExtra.owner.slice(2) as "header" | "footer" : null;
  const partContent = partContentOf(selected);
  const partHref = partContent ? bindingLink(partContent.owner.props, partContent.binding) : null;
  const selBlock = selExtra?.kind === "block" ? selExtra.block : selNode?.node.type === "roseBlock" ? String(selNode.node.props.block) : selected?.startsWith("block:") ? selected.slice(6) : null;
  const selSection = selNode?.node.type === "legacy" ? sectionOf(String(selNode.node.props.sectionId)) : undefined;

  /* -------------------------------------- looks: parts of old sections and scenes */

  /** What's selected as a look's target (a field or marked piece of an old section or scene, or the whole of one). */
  const lookTarget: { target: string; kind: PagesAPI.LookKind } | null = (() => {
    const x = selExtra;
    if (x?.kind === "detail" && !x.owner.startsWith("r:")) return { target: `${x.owner}/${x.target}`, kind: x.lookKind };
    if (x?.kind === "auto" && x.target) return { target: `${x.owner}/${x.target}`, kind: /^(img|picture)$/.test(x.tag) ? "image" : x.tag === "video" ? "video" : /^(button|a)$/.test(x.tag) ? "button" : /^(h[1-6]|p|blockquote|li)$/.test(x.tag) ? "text" : "box" };
    // A scene's words are one look for every language (…title, not …title.en).
    if (x?.kind === "slot") return { target: `${x.owner}/${x.path.replace(/\.(ar|en|he)$/, "")}`, kind: x.edit === "media" ? (x.media === "video" ? "video" : "image") : x.link ? "button" : "text" };
    if (x?.kind === "part") return { target: `${x.owner}/@${x.name}`, kind: PART_KIND[x.name] ?? "box" };
    if (selSection) return { target: `s:${selSection.id}`, kind: "box" };
    if (selBlock) return { target: `b:${selBlock}`, kind: "box" };
    return null;
  })();
  const looks = looksOf(working);
  /** The look as a node, for the look and motion panels (their changes become setLookStyle/setLookMotion). */
  const lookSel: PagesAPI.PageTreeNode | null = lookTarget
    ? { id: `look:${lookTarget.target}`, type: { text: "text", button: "button", image: "image", video: "video", box: "section" }[lookTarget.kind], props: {}, style: looks[lookTarget.target]?.style, motion: looks[lookTarget.target]?.motion }
    : null;
  /**
   * The style panels for a state of `node` (mouse over, focused, pressed): they edit the
   * state's view and their changes go back inside each screen's look (states.ts).
   */
  const stateLooks = (node: PagesAPI.PageTreeNode, state: Exclude<StateChoice, "normal">, onOps: (label: string, ops: PagesAPI.PageDraftOp[]) => void, wordy: boolean) => {
    const view = stateView(node, state);
    const put = (label: string, ops: PagesAPI.PageDraftOp[]) => onOps(label, stateOps(node, state, ops));
    return (
      <div className="space-y-3" data-testid="studio-state-panels" data-state={state}>
        <StatePresets node={node} view={view} state={state} screen={screen} busy={busy} onOps={put} onOwn={onOps} />
        {node.type === "button" ? <ButtonStylePanel node={view} screen={screen} busy={busy} onOps={put} inState /> : null}
        {wordy || node.type === "button" || node.type === "icon" ? <TextStylePanel node={view} screen={screen} busy={busy} onOps={put} only={node.type === "button" ? ["weight", "letters"] : node.type === "icon" ? ["color"] : ["weight", "color", "letters"]} /> : null}
        {wordy ? <TypeMorePanel node={view} screen={screen} busy={busy} onOps={put} inState /> : null}
        <BoxPanel node={view} screen={screen} busy={busy} onOps={put} skip={boxSkip(node.type)} />
        <FiltersPanel node={view} screen={screen} busy={busy} onOps={put} />
        <LookPanel node={view} screen={screen} busy={busy} onOps={put} onPreview={() => undefined} limited={node.id.startsWith("look:")} inState />
        <TransitionPanel node={node} screen={screen} busy={busy} onOps={onOps} />
      </div>
    );
  };
  const lookChange = (label: string, ops: PagesAPI.PageDraftOp[]) => {
    if (!lookTarget) return;
    const mapped = ops.map((o): PagesAPI.PageDraftOp =>
      o.op === "setStyle" && o.nodeId.startsWith("look:")
        ? { op: "setLookStyle", target: o.nodeId.slice(5), kind: lookTarget.kind, screen: o.screen, style: o.style }
        : o.op === "setMotion" && o.nodeId.startsWith("look:")
          ? { op: "setLookMotion", target: o.nodeId.slice(5), kind: lookTarget.kind, motion: o.motion }
          : o,
    );
    void change(label, mapped);
  };
  /** A field's words in a language: a scene's word in its own field (…title.en), else that language's own. */
  const wordOf = (x: Extract<Extra, { kind: "slot" }>, l: Lang) => {
    const s = sectionOf(x.sectionId);
    const v = wordLang(x.path) ? getPath(s?.data, parsePath(x.path.replace(/\.(ar|en|he)$/, `.${l}`))) : ownValue(s, l, main, parsePath(x.path));
    return typeof v === "string" ? v : "";
  };
  const saveWord = (x: Extract<Extra, { kind: "slot" }>, l: Lang, v: string) => {
    const empty = !v.trim();
    if (wordLang(x.path)) return void setField(x.sectionId, parsePath(x.path.replace(/\.(ar|en|he)$/, `.${l}`)), empty ? null : v, main);
    void setField(x.sectionId, parsePath(x.path), empty ? null : v, l);
  };
  const canUndo = history.current.done.length > 0;
  const canRedo = history.current.undone.length > 0;
  const topAt = selected ? pageKids.findIndex((n) => n.id === selected) : -1;

  /* ------------------------------------------------- the tree's own elements */

  const screen: PagesAPI.TreeScreen = device === "tablet" ? "tablet" : device === "phone" ? "mobile" : "base";
  const makeIds = () => idMaker((x) => Boolean(index?.nodes.has(x)));
  const nodeOf = (sid: string | null | undefined) => (sid ? index?.nodes.get(sid)?.node : undefined);
  const selFree = selNode && isFree(selNode.node.type) ? selNode.node : undefined;
  // ر4 (docs/cms-editor-comfort-plan.ar.md): one group at a time is the basics first and the groups as lines under
  // them, each saying what is set in it: in the editor's column, in the settings floating beside the element (its
  // strips open the lines too) and in a phone's sheet (one group at a time, always). Nothing is open at first where
  // the basics are all (a press opens a line, and closes the one open); where the content is the thing itself (a
  // slider's slides, a block's items) it opens under them; with no basics, the content, as before.
  const foldOn = sections || phone;
  // (Opened on its own, F, the basics step aside: its content opens.)
  const foldOpen: InspectorGroupId | null = fold.for === selected ? fold.open : focus ? "content" : opensOn(selFree?.type);
  // What a group's card leaves out: the basics show it.
  const foldSkip = foldOn && !focus ? skipped(selFree?.type) : undefined;
  const foldState: InspectorFoldState | null = foldOn ? {
    open: foldOpen,
    onToggle: (g) => setFold({ for: selected, open: foldOpen === g ? null : g }),
    line: (g) => groupLine(selFree, g, screen, shopLang),
  } : null;
  // The frame shows the state being edited on the element (the editor's mouse never reaches the page), again after each reload.
  const siteOpen = leftTab === "styles" && siteSel ? styleOf(ss.styles, siteSel) : null;
  const stateTarget = styleState === "normal" ? "" : siteOpen ? `s:${siteOpen.kind}:${siteOpen.id}` : lookTarget && lookTarget.kind !== "box" ? `t:${lookTarget.target}` : selFree ? `n:${selFree.id}` : "";
  const frameReady = Boolean(layout);
  useEffect(() => {
    if (!frameReady) return;
    if (!stateTarget) send({ type: "previewState", state: null });
    else if (stateTarget.startsWith("s:")) {
      const [, kind, id] = stateTarget.split(":");
      send({ type: "previewState", state: styleState, style: { id, kind } });
    } else send({ type: "previewState", state: styleState, ...(stateTarget.startsWith("t:") ? { target: stateTarget.slice(2) } : { nodeId: stateTarget.slice(2) }) });
  }, [stateTarget, styleState, frameReady, layout?.viewVersion, send]);
  const selSiblings = selNode?.parentId ? index?.nodes.get(selNode.parentId)?.children ?? [] : [];
  const selPos = selected ? selSiblings.indexOf(selected) : -1;
  /** Sends changes; selects `then` once they're saved. */
  const change = async (label: string, ops: PagesAPI.PageDraftOp[], then?: string | null) => {
    if (!ops.length) return;
    if (!(await run(label, ops)) || then === undefined) return;
    setSelected(then);
    setMore([]);
    // On a phone, what was just added is selected: the Add sheet gets out of its way, so it shows.
    if (phone && then && sheetView === "add") setSheet(false);
    revealNext.current = then;
    if (then) send({ type: "reveal", nodeId: then });
  };
  const probe = (kind: AddKind): PagesAPI.PageTreeNode => {
    const n = makeNode(kind, shopLang, (p) => `__${p}`);
    return { ...n, id: "__new" };
  };
  /** What adding works from: the page, what's measured, and where a scene without a place shows. */
  const insertCtx = (ids = makeIds()): InsertCtx | null => (index ? { index, up, extras, pageIndex: indexAt, ids } : null);
  /** Adds `node` before, after or inside `anchor` (at `spot` over a section). */
  const addNode = (node: PagesAPI.PageTreeNode, where: Where, anchor: string | null, spot?: Spot, label = tr("إضافة", "Add"), ids = makeIds()) => {
    const c = insertCtx(ids);
    const plan = c ? insertOps(c, anchor, node, where, spot) : null;
    if (!plan) return void toast.error(tr("ما بينفع يتضاف هون", "It can't be added here"));
    void change(label, plan.ops, plan.select);
  };
  /** Adds a kind from the Add panel (or a drop); a picture or clip is chosen first. */
  const addKind = (kind: AddKind, src?: string, where: Where = addWhereNow, anchor: string | null = selected, spot?: Spot) => {
    const need = NEEDS[kind];
    if (need && !src) return setAsked({ media: need, then: (url) => addKind(kind, url, where, anchor, spot) });
    const ids = makeIds();
    const made = makeNode(kind, shopLang, ids, src);
    // A new 3D model takes the store pack's finish, lights and floor.
    const node = made.type === "model3d" && storeKit ? { ...made, props: { ...made.props, finish: storeKit.model.finish, lights: { preset: storeKit.model.lights }, floor: storeKit.model.floor } } : made;
    addNode(node, where, anchor, spot, tr("إضافة", "Add"), ids);
  };
  /** A new section with columns, after the selection's page item (or at the page's end). */
  const addSection = (widths: number[], where: Where = "after") => {
    const ids = makeIds();
    const node = newSection(widths, ids);
    const c = insertCtx(ids);
    const plan = c ? insertOps(c, selected, node, where) ?? insertOps(c, null, node, "after") : null;
    if (plan) void change(tr("قسم بأعمدة", "Section with columns"), plan.ops, node.children![0].id);
  };
  /** Whether something can go where chosen next to the selection (a probe, nothing is sent). */
  const canAdd = (kind: AddKind, where: Where) => {
    const c = insertCtx((p) => `__${p}`);
    return Boolean(c && insertOps(c, selected, probe(kind), where));
  };
  const whereOk: Record<Where, boolean> = { before: canAdd("heading", "before"), after: canAdd("heading", "after"), inside: canAdd("heading", "inside") || canAdd("section", "inside") };
  const addWhereNow: Where = whereOk[addWhere] ? addWhere : whereOk.after ? "after" : whereOk.inside ? "inside" : "before";
  /** Moves an element to a place (its index there counted without the element itself). */
  const moveTo = (nodeId: string, place: { parentId: string; index: number }) => {
    const at = index?.nodes.get(nodeId);
    const into = index?.nodes.get(place.parentId);
    if (!at || !into) return;
    if (at.parentId === place.parentId && into.children.indexOf(nodeId) === place.index) return;
    void change(tr("نقل", "Move"), [{ op: "move", nodeId, parentId: place.parentId, index: Math.max(0, Math.min(place.index, into.children.filter((c) => c !== nodeId).length)) }], nodeId);
  };
  /** One step earlier or later among the elements beside it. */
  const nudge = (nodeId: string, delta: number) => {
    const at = index?.nodes.get(nodeId);
    if (!at?.parentId || !index) return;
    moveTo(nodeId, { parentId: at.parentId, index: index.nodes.get(at.parentId)!.children.indexOf(nodeId) + delta });
  };
  /** Where a page-level item goes: after the selection's own page-level item, else at the end. */
  const pageSpot = () => {
    const kids = index?.nodes.get(index.root)?.children ?? [];
    let at = selected;
    while (at && index?.nodes.get(at)?.parentId && index.nodes.get(at)!.parentId !== index.root) at = index.nodes.get(at)!.parentId;
    const i = at ? kids.indexOf(at) : -1;
    return i >= 0 ? i + 1 : kids.length;
  };
  /** A block's published sections as copies of their own (new ids), to place on this page. */
  const blockCopies = async (blockId: string) => {
    const { tree } = await PagesAPI.getPageTree(blockId);
    const ids = makeIds();
    return (tree.root.children ?? []).filter((n) => n.type === "section").map((n) => copyOf(n, ids));
  };
  const saveBlock = async (section: PagesAPI.PageTreeNode, name: string, link: boolean) => {
    try {
      const block = await PagesAPI.createBlock(name, [section]);
      void qc.invalidateQueries({ queryKey: ["page-blocks"] });
      toast.success(tr("انحفظ البلوك", "The block was saved"));
      if (!link || !index) return;
      const at = index.nodes.get(index.root)?.children.indexOf(section.id) ?? -1;
      const linkNode: PagesAPI.PageTreeNode = { id: makeIds()("blk"), type: "block", props: { blockId: block.id } };
      void change(tr("ربط البلوك", "Link the block"), [{ op: "insert", parentId: index.root, index: Math.max(0, at), node: linkNode }, { op: "remove", nodeId: section.id }], linkNode.id);
    } catch (e) {
      toast.error(tr("ما انحفظ البلوك", "The block wasn't saved"), { description: getApiErrorMessage(e) });
    }
  };
  /** The selected element becomes a main component; an instance of it takes its place here. */
  const makeComponent = async (node: PagesAPI.PageTreeNode, name: string) => {
    if (!index) return;
    const parentId = index.nodes.get(node.id)?.parentId;
    if (!parentId) return;
    const at = index.nodes.get(parentId)!.children.indexOf(node.id);
    // Its place on this page stays with the instance; its look goes to the component.
    const style = Object.fromEntries(Object.entries((node.style ?? {}) as Record<string, Record<string, unknown> | undefined>).map(([screen, st]) => { const { layer: _layer, ...rest } = st ?? {}; return [screen, rest]; }).filter(([, st]) => Object.keys(st as object).length));
    try {
      const c = await PagesAPI.createComponent(name, { ...structuredClone(node), ...(Object.keys(style).length ? { style } : { style: undefined }) });
      qc.setQueryData(["page-components"], (was: PagesAPI.ComponentInfo[] | undefined) => [c, ...(was ?? []).filter((x) => x.id !== c.id)]);
      const place = placeOnly(node.style);
      const inst: PagesAPI.PageTreeNode = { ...newInstance(c, makeIds()), ...(place ? { style: place } : {}) };
      await change(say("مكوّن رئيسي|Main component|רכיב ראשי"), [{ op: "remove", nodeId: node.id }, { op: "insert", parentId, index: Math.max(0, at), node: inst }], inst.id);
      toast.success(say("صار مكوّن رئيسي: غيّره مرة وبيتغيّر بكل مكان|It's a main component now: change it once, it changes everywhere|זה רכיב ראשי עכשיו: שנה פעם אחת וזה משתנה בכל מקום"));
    } catch (e) {
      toast.error(say("ما انعمل المكوّن|The component wasn't made|הרכיב לא נוצר"), { description: getApiErrorMessage(e) });
    }
  };
  /** An instance becomes a plain copy of its variant (with its own changes), in its place. */
  const detachInstance = (inst: PagesAPI.PageTreeNode, variant: PagesAPI.PageTreeNode) => {
    if (!index) return;
    const parentId = index.nodes.get(inst.id)?.parentId;
    if (!parentId) return;
    const at = index.nodes.get(parentId)!.children.indexOf(inst.id);
    const copy = detached(inst, variant, makeIds());
    void change(say("فصل المكوّن|Detach the component|ניתוק הרכיב"), [{ op: "remove", nodeId: inst.id }, { op: "insert", parentId, index: Math.max(0, at), node: copy }], copy.id);
  };
  /** A main component's next variant: a copy of its last one, named after its number. */
  const addVariant = () => {
    if (!index) return;
    const sec = (index.nodes.get(index.root)?.children ?? []).map((x) => index.nodes.get(x)?.node).find((n) => n?.type === "section");
    const last = sec?.children?.at(-1);
    if (!sec || !last) return;
    const copy = { ...copyOf(last, makeIds()), name: `${say("نسخة|Variant|גרסה")} ${(sec.children?.length ?? 0) + 1}` };
    void change(say("نسخة جديدة|New variant|גרסה חדשה"), [{ op: "insert", parentId: sec.id, index: sec.children!.length, node: copy }], copy.id);
  };
  const addBlock = async (b: PagesAPI.BlockInfo, linked: boolean) => {
    if (!index) return;
    const at = pageSpot();
    if (linked) {
      const linkNode: PagesAPI.PageTreeNode = { id: makeIds()("blk"), type: "block", props: { blockId: b.id } };
      return void change(tr("بلوك مربوط", "Linked block"), [{ op: "insert", parentId: index.root, index: at, node: linkNode }], linkNode.id);
    }
    try {
      const copies = await blockCopies(b.id);
      if (copies.length) void change(tr("نسخة من بلوك", "A copy of a block"), copies.map((node, i) => ({ op: "insert" as const, parentId: index.root, index: at + i, node })), copies[0].id);
    } catch (e) {
      toast.error(tr("ما قدرنا نجيب البلوك", "Couldn't get the block"), { description: getApiErrorMessage(e) });
    }
  };
  /** A linked block becomes copies of its sections here, changed on their own. */
  const unlinkBlock = async (linkNode: PagesAPI.PageTreeNode) => {
    if (!index) return;
    try {
      const copies = await blockCopies(String(linkNode.props.blockId));
      const at = index.nodes.get(index.root)?.children.indexOf(linkNode.id) ?? -1;
      if (at < 0) return;
      void change(tr("فكّ ربط البلوك", "Unlink the block"), [...copies.map((node, i) => ({ op: "insert" as const, parentId: index.root, index: at + i, node })), { op: "remove", nodeId: linkNode.id }], copies[0]?.id);
    } catch (e) {
      toast.error(tr("ما قدرنا نجيب البلوك", "Couldn't get the block"), { description: getApiErrorMessage(e) });
    }
  };
  /** Every selected element of the tree (the main one last), and those that can be copied or deleted (not cells). */
  const chosen = [...new Set([...more, ...(selected ? [selected] : [])])].filter((x) => isFree(index?.nodes.get(x)?.node.type));
  const loose = chosen.filter((x) => nodeOf(x)?.type !== "cell");
  const multi = chosen.length > 1;
  const rtl = layout?.dir === "rtl";
  /** Shift+click: adds an element to the selection, or takes it out. */
  const toggleChosen = (x: string) => {
    if (chosen.includes(x)) {
      const rest = chosen.filter((c) => c !== x);
      setSelected(rest.at(-1) ?? null);
      setMore(rest.slice(0, -1));
    } else {
      setMore(chosen);
      setSelected(x);
    }
  };
  /** Ctrl+A: everything beside the selected element (in the same place). */
  const selectBeside = () => {
    const parent = selected ? index?.nodes.get(selected)?.parentId : null;
    const all = parent ? (index!.nodes.get(parent)!.children.filter((c) => isFree(index!.nodes.get(c)?.node.type))) : [];
    if (all.length < 2) return;
    setSelected(all[all.length - 1]);
    setMore(all.slice(0, -1));
  };
  /** Every element of the page like the selected one (same kind). */
  const selectSimilar = () => {
    const type = selFree?.type;
    if (!index || !type) return;
    const all = inTreeOrder(index, [...index.nodes.values()].filter((n) => n.node.type === type).map((n) => n.node.id));
    setSelected(all[all.length - 1] ?? null);
    setMore(all.slice(0, -1));
  };
  const copyChosen = () => {
    if (!index || !loose.length) return;
    if (copyNodes(inTreeOrder(index, loose).map((x) => nodeOf(x)!))) toast.success(loose.length > 1 ? tr(`انسخوا ${loose.length}`, "{0} copied", [loose.length]) : tr("انسخ", "Copied"));
  };
  const cutChosen = () => {
    if (!loose.length) return;
    copyChosen();
    void change(tr("قص", "Cut"), loose.map((x): PagesAPI.PageDraftOp => ({ op: "remove", nodeId: x })), null);
  };
  const pasteHere = () => {
    if (!index) return;
    const nodes = clipboardNodes();
    if (!nodes.length) return void toast.error(tr("ما في إشي منسوخ", "Nothing is copied"));
    const plan = pasteOps(index, selected && index.nodes.has(selected) ? selected : null, nodes, makeIds());
    if (plan) void change(tr("لصق", "Paste"), plan.ops, plan.first);
  };
  /** Each selected element copied right after itself (the last ones first, so places stay right). */
  const duplicateChosen = () => {
    if (!index || !loose.length) return;
    const ids = makeIds();
    const ops: PagesAPI.PageDraftOp[] = [];
    for (const x of inTreeOrder(index, loose).reverse()) {
      const at = index.nodes.get(x);
      if (!at?.parentId) continue;
      ops.push({ op: "insert", parentId: at.parentId, index: index.nodes.get(at.parentId)!.children.indexOf(x) + 1, node: copyOf(at.node, ids) });
    }
    const last = ops[0];
    void change(tr("نسخة", "Copy"), ops, last && last.op === "insert" ? last.node.id : null);
  };
  const copyLookOf = () => {
    const n = nodeOf(selected);
    if (n && isFree(n.type) && copyLook(n)) toast.success(tr("انسخ الشكل", "The look was copied"));
  };
  const pasteLook = () => {
    const look = clipboardLook();
    if (!look) return void toast.error(tr("ما في شكل منسوخ", "No look is copied"));
    if (chosen.length) void change(tr("لصق الشكل", "Paste the look"), chosen.flatMap((x) => pasteLookOps(nodeOf(x)!, look)));
  };
  const groupChosen = () => {
    const g = index ? groupOps(index, chosen, makeIds()) : null;
    if (g) void change(tr("تجميع", "Group"), g.ops, g.group);
  };
  const ungroupSelected = () => {
    const ops = index && selected ? ungroupOps(index, selected) : null;
    if (ops) void change(tr("فك التجميع", "Ungroup"), ops, index!.nodes.get(selected!)?.children[0] ?? null);
  };
  const toggleLock = (x: string) => {
    pointSelection.current.cancel();
    const next = new Set(locked);
    if (next.has(x)) next.delete(x);
    else next.add(x);
    setLocked(next);
    saveLocked(id, next);
  };
  /** Hidden on the screen shown (and the smaller ones that follow it), or shown again there. */
  const hiddenHere = (x: string) => {
    const n = nodeOf(x);
    return Boolean(n && shownLook(n, screen, "hidden") === true);
  };
  const toggleHidden = (x: string) => {
    const n = nodeOf(x);
    if (!n || !isFree(n.type)) return;
    const hide = !hiddenHere(x);
    void change(hide ? tr("إخفاء", "Hide") : tr("إظهار", "Show"), [styleOp(n, screen, { hidden: hide ? true : screen === "base" ? null : false })]);
  };
  const rename = (x: string, name: string) => void change(tr("اسم", "Name"), [{ op: "setName", nodeId: x, name: name.trim() || null }]);
  const placedItems = () =>
    chosen.flatMap((x) => {
      const node = nodeOf(x);
      const box = shapeOf(x)?.box;
      const holder = holderOf(x);
      return node && box && holder ? [{ node, box, holder }] : [];
    });
  const allPlaced = multi && chosen.every((x) => Boolean(placedOn(nodeOf(x)!, screen)));
  const multiActions: MultiActions = {
    onDelete: () => setAsking({ kind: "deleteMany", ids: loose }),
    onDuplicate: duplicateChosen,
    onCopy: copyChosen,
    onGroup: index && groupOps(index, chosen, (x) => `__${x}`) ? groupChosen : null,
    onAlign: allPlaced ? (how) => void change(tr("صفّ", "Line up"), alignOps(placedItems(), how, screen, rtl)) : null,
    onDistribute: allPlaced && chosen.length >= 3 ? (across) => void change(tr("مسافات متساوية", "Even gaps"), distributeOps(placedItems(), across, screen, rtl)) : null,
    onSelf: (self) => void change(tr("وين بيقعدوا", "Where they sit"), chosen.map((x) => styleOp(nodeOf(x)!, screen, { self }))),
    onSameWidth: () => {
      const first = shapeOf(chosen[0]);
      if (first) void change(tr("نفس العرض", "Same width"), chosen.slice(1).map((x) => styleOp(nodeOf(x)!, screen, { width: `${Math.round(first.box.w / zoom)}px` })));
    },
    onSameLook: () => {
      const first = nodeOf(chosen[0]);
      if (first) void change(tr("نفس الشكل", "Same look"), chosen.slice(1).flatMap((x) => pasteLookOps(nodeOf(x)!, { v: 1, style: first.style, motion: first.motion, type: first.type })));
    },
    onClear: () => setMore([]),
  };
  /** The right-click menu for what's selected. */
  const menuItems = (): MenuItem[] => {
    const one = selected && isFree(nodeOf(selected)?.type) ? selected : null;
    const kind = nodeOf(selected)?.type;
    return [
      ...(menu?.candidates?.length ? [{ label: tr("العناصر تحت المؤشر", "Objects under the pointer"), onClick: () => {}, disabled: true }, ...menu.candidates.slice(0, 30).map(sid => ({ label: label(sid), onClick: () => select(sid, true) })), "line" as const] : []),
      { label: tr("نسخ", "Copy"), keys: "Ctrl+C", onClick: copyChosen, disabled: !loose.length },
      { label: tr("قص", "Cut"), keys: "Ctrl+X", onClick: cutChosen, disabled: !loose.length },
      { label: tr("لصق", "Paste"), keys: "Ctrl+V", onClick: pasteHere, disabled: !clipboardNodes().length },
      { label: tr("نسخة هون", "Duplicate"), keys: "Ctrl+D", onClick: duplicateChosen, disabled: !loose.length },
      "line",
      { label: tr("نسخ الشكل", "Copy the look"), keys: "Ctrl+Alt+C", onClick: copyLookOf, disabled: !one },
      { label: tr("لصق الشكل", "Paste the look"), keys: "Ctrl+Alt+V", onClick: pasteLook, disabled: !chosen.length || !clipboardLook() },
      "line",
      { label: tr("جمّعهم", "Group them"), keys: "Ctrl+G", onClick: groupChosen, disabled: !(index && groupOps(index, chosen, (x) => `__${x}`)) },
      { label: tr("فك التجميع", "Ungroup"), keys: "Ctrl+Shift+G", onClick: ungroupSelected, disabled: !(index && selected && ungroupOps(index, selected)) },
      { label: tr("حدد الأب", "Select the parent"), keys: "Esc", onClick: () => select(parentOf(selected), true), disabled: !parentOf(selected) },
      { label: tr("حدد كل اللي متله", "Select all like it"), onClick: selectSimilar, disabled: !one },
      { label: tr("حدد اللي جنبه", "Select those beside it"), keys: "Ctrl+A", onClick: selectBeside, disabled: !one },
      "line",
      { label: one && locked.has(one) ? tr("فك القفل", "Unlock") : tr("اقفل (ما بينختار بالكبس)", "Lock (clicks pass through)"), onClick: () => one && toggleLock(one), disabled: !one || kind === "cell" },
      { label: one && hiddenHere(one) ? tr("أظهره على هالشاشة", "Show it on this screen") : tr("خبّيه على هالشاشة", "Hide it on this screen"), onClick: () => one && toggleHidden(one), disabled: !one },
      "line",
      { label: multi ? tr(`احذف ${loose.length}`, "Delete {0}", [loose.length]) : tr("احذف", "Delete"), keys: "Del", danger: true, onClick: () => (loose.length > 1 ? setAsking({ kind: "deleteMany", ids: loose }) : loose[0] && setAsking({ kind: "delete", nodeId: loose[0], name: label(loose[0]), tree: true })), disabled: !loose.length },
    ];
  };
  /** Alt+arrow: the selected elements move by a pixel (Shift: ten), freely placed ones over their container. */
  const nudgeBy = (d: Pt) => {
    const targets = chosen;
    const nz = nudging.current;
    if(targets.some(needsPlaneMove)){
      if(busy)return;
      if(!nz.planes){
        const snapshots=targets.map(id=>{const n=nodeOf(id),frame=planeOf(id),holder=parentPlaneOf(id),parentId=index?.nodes.get(id)?.parentId;return n&&frame&&holder&&parentId?{id,frame,holder,parentId,look:effectiveLook(n,screen),movement:movementOf(n,screen),free:Boolean(placedOn(n,screen))}:null;});
        if(snapshots.some(item=>!item))return;
        nz.planes=snapshots as NonNullable<typeof nz.planes>;
      }
      nz.dx+=d.x;nz.dy+=d.y;
      const planned=nz.planes.map(item=>({item,change:planeNudgePatch(item.frame,item.holder,item.look,{x:nz.dx,y:nz.dy},item.movement,dragPrefs.inside,rtl)}));
      const ops=planned.filter(item=>item.change).map(({item,change})=>styleOp(nodeOf(item.id)!,screen,change!.patch));
      previewGeometry(ops);
      window.clearTimeout(nz.timer);
      nz.timer=window.setTimeout(()=>{nudging.current={dx:0,dy:0,timer:0};if(ops.length)void change(tr("تحريك","Nudge"),[...new Set(nz.planes!.filter(item=>!item.free).map(item=>item.parentId))].flatMap(pinHolder).concat(ops)).finally(clearGeometry);else clearGeometry();},450);
      return;
    }
    nz.dx += d.x;
    nz.dy += d.y;
    for (const x of targets) {
      const n = nodeOf(x);
      if (!n) continue;
      const bx = Number(shownLook(n, screen, "moveX") ?? 0);
      const by = Number(shownLook(n, screen, "moveY") ?? 0);
      send({ type: "previewLook", nodeId: x, vars: { "--pt-x": `${bx + nz.dx}px`, "--pt-y": `${by + nz.dy}px` } });
    }
    window.clearTimeout(nz.timer);
    nz.timer = window.setTimeout(() => {
      const { dx, dy } = nudging.current;
      nudging.current = { dx: 0, dy: 0, timer: 0 };
      const round = (v: number) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
      const within = (v: number) => Math.max(-1000, Math.min(1000, v));
      const ops = targets.flatMap((x): PagesAPI.PageDraftOp[] => {
        const n = nodeOf(x);
        if (!n) return [];
        const place = placedOn(n, screen);
        const holder = holderOf(x);
        if (place && holder) {
          const w = holder.w / zoom;
          const h = holder.h / zoom;
          return [styleOp(n, screen, { layer: { ...place, x: round(place.x + (dx / w) * 100 * (rtl ? -1 : 1)), y: round(place.y + (dy / h) * 100) } })];
        }
        const mx = within(Number(shownLook(n, screen, "moveX") ?? 0) + dx);
        const my = within(Number(shownLook(n, screen, "moveY") ?? 0) + dy);
        return [styleOp(n, screen, { moveX: mx || null, moveY: my || null })];
      });
      void change(tr("تحريك", "Nudge"), ops);
    }, 450);
  };
  const copySelected = () => {
    if (!selFree || !selNode?.parentId) return;
    const copy = copyOf(selFree, makeIds());
    void change(tr("نسخة", "Copy"), [{ op: "insert", parentId: selNode.parentId, index: selPos + 1, node: copy }], copy.id);
  };

  /**
   * The place under the pointer that takes `node` (and the others dragged with it, `group`), and
   * where among what it holds: the pointer projected onto its rows (space.ts slotAt), so a wrapping
   * grid works by row and then along it. The index is counted without what's dragged.
   */
  const dropAt = (p: Pt, node: PagesAPI.PageTreeNode, group: string[] = [node.id]): Drop | null => {
    if (!index || !inFrame(p)) return null;
    const dragged = new Set([node.id, ...group]);
    const nodes = [...dragged].map((x) => index.nodes.get(x)?.node).filter((x): x is PagesAPI.PageTreeNode => Boolean(x));
    const hit = pickAt(grid.near(p).filter((x) => !dragged.has(x.id)), p);
    for (let at: string | null = hit?.inside ? hit.id : null; at && at !== index.root; at = index.nodes.get(at)?.parentId ?? up.get(at) ?? null) {
      const box = shapeOf(at)?.box;
      // Over an old section or a scene, things are placed freely (dropFor), not in a row.
      const kind = index.nodes.get(at)?.node.type;
      if (!box || kind === "legacy" || kind === "roseBlock" || !index.nodes.has(at) || !nodes.every((n) => canHold(index, at!, n))) continue;
      const kids = index.nodes.get(at)!.children.filter((c) => !dragged.has(c));
      // What's placed freely isn't in the rows.
      const inRows = kids.map((c) => ({ c, b: shapeOf(c)?.box, n: index.nodes.get(c)?.node })).filter((x): x is { c: string; b: Box; n: PagesAPI.PageTreeNode } => Boolean(x.b && x.b.w > 0 && x.b.h > 0 && x.n && !placedOn(x.n, screen)));
      const slot = slotAt(p, inRows.map((x) => x.b), holdsOf(at) ?? box, rtl);
      const i = slot.index >= inRows.length ? kids.length : kids.indexOf(inRows[slot.index].c);
      return { parentId: at, index: i, line: slot.line, box };
    }
    return null;
  };

  /**
   * Where something dragged from the Add panel lands: inside a place of the tree that takes
   * it; on the line between two page items (near it); else over the old section or scene
   * under the pointer, placed freely where it's dropped.
   */
  const dropFor = (p: Pt, kind: AddKind): Drop | null => {
    if (!index || !layout || !inFrame(p)) return null;
    const node = probe(kind);
    const inTree = dropAt(p, node);
    if (inTree) return inTree;
    const items = topItems.map((id) => ({ id, box: shapeOf(id)?.box })).filter((x): x is { id: string; box: Box } => Boolean(x.box && x.box.h > 0));
    const band = 28;
    for (let i = 0; i <= items.length; i++) {
      const above = items[i - 1];
      const below = items[i];
      const y = above && below ? (above.box.y + above.box.h + below.box.y) / 2 : above ? above.box.y + above.box.h : below ? below.box.y : null;
      if (y === null || Math.abs(p.y - y) > band) continue;
      const anchor = above ? above.id : below!.id;
      const where: Where = above ? "after" : "before";
      const c = insertCtx((x) => `__${x}`);
      if (!c || !insertOps(c, anchor, node, where)) continue;
      return { parentId: index.root, index: -1, line: { x: frameBox.x, y: y - 2, w: frameBox.w, h: 4 }, box: { x: frameBox.x, y: y - 14, w: frameBox.w, h: 28 }, page: { anchor, where } };
    }
    // Over a section or scene: the page item under the pointer, at the pointer's spot of its layer.
    const under = items.find((x) => p.y >= x.box.y && p.y <= x.box.y + x.box.h);
    if (!under) return null;
    const c = insertCtx((x) => `__${x}`);
    if (!c || !insertOps(c, under.id, node, "inside")) return null;
    // The layer objects sit on: the section, or one screen of a taller scene (it stays in sight).
    const vh = layout.viewport.h * zoom;
    const h = Math.min(under.box.h, vh);
    const top = Math.min(Math.max(under.box.y, frameBox.y), under.box.y + under.box.h - h);
    const holder = { x: under.box.x, y: top, w: under.box.w, h };
    const spot = placeFor({ x: p.x, y: p.y, w: 0, h: 0 }, holder, "center", layout.dir === "rtl");
    const mark = { x: p.x - 60, y: p.y - 22, w: 120, h: 44 };
    return { parentId: index.root, index: -1, line: { x: mark.x, y: mark.y + mark.h - 2, w: mark.w, h: 2 }, box: mark, over: { anchor: under.id, spot } };
  };

  // The lines between side-by-side cells of the selected columns (or of the selected cell's columns).
  const handleCols = selNode?.node.type === "columns" ? selected : selNode?.node.type === "cell" ? selNode.parentId : null;
  const handles = (() => {
    const at = handleCols ? index?.nodes.get(handleCols) : undefined;
    if (!at || editing || at.children.length < 2) return [];
    const boxes = at.children.map((c) => shapeOf(c)?.box);
    if (boxes.some((b) => !b)) return [];
    const bs = boxes as Box[];
    if (bs.some((b) => Math.abs(b.y - bs[0].y) > 2)) return [];
    return bs.slice(0, -1).map((a, i) => {
      const b = bs[i + 1];
      const rtl = a.x > b.x;
      return { i, x: rtl ? (b.x + b.w + a.x) / 2 : (a.x + a.w + b.x) / 2, y: Math.max(a.y, b.y), h: Math.min(a.h, b.h), left: Math.min(a.x, b.x), right: Math.max(a.x + a.w, b.x + b.w), rtl, widths: bs.map((q) => q.w) };
    });
  })();
  const commitWidths = (colsId: string, w12: number[]) => {
    const n = nodeOf(colsId);
    if (n) void change(tr("عرض الأعمدة", "Column widths"), [styleOp(n, screen, { widths: reduceWidths(w12) })]);
  };
  const rel = (b: Box) => ({ left: b.x - frameBox.x, top: b.y - frameBox.y, width: b.w, height: b.h });
  /** The box a freely placed element sits in, on the canvas. */
  const holderOf = (sid: string): Box | null => {
    const it = layout?.items.find((i) => i.kind === "node" && i.id === sid);
    return it && it.kind === "node" && it.holder && layout ? toScreen(it.holder, layout.scroll, pan, zoom) : null;
  };

  /* ------------------------------------------------- dragging (phase 9) */

  const itemOf = (sid: string) => {
    const it = layout?.items.find((i) => i.kind === "node" && i.id === sid);
    return it && it.kind === "node" ? it : null;
  };
  /** Where what a place holds sits, on the canvas: a section's inner box, else its own. */
  const holdsOf = (sid: string): Box | null => {
    const it = itemOf(sid);
    return it?.inner && layout ? toScreen(it.inner, layout.scroll, pan, zoom) : shapeOf(sid)?.box ?? null;
  };
  /** An element's own size before its turn and scale, on the screen (a shop that measures it). */
  const sizeOf = (sid: string) => {
    const it = itemOf(sid);
    return it?.size ? { w: it.size.w * zoom, h: it.size.h * zoom } : null;
  };
  const parentScaleOf = (sid: string) => itemOf(sid)?.parentScale ?? 1;
  const planeOf=(sid:string)=>{const p=itemOf(sid)?.geometry?.plane;return p&&layout?canvasPlane(p,layout.scroll,pan,zoom):null;};
  const parentPlaneOf=(sid:string)=>{const p=itemOf(sid)?.geometry?.holderPlane;return p&&layout?canvasPlane(p,layout.scroll,pan,zoom):null;};
  const needsPlaneMove=(sid:string)=>{const n=nodeOf(sid),scroll=itemOf(sid)?.geometry?.holderScroll;if(n&&itemOf(sid)?.geometry&&planeTrouble(sid)!==null&&movableByBox(sid))return false;return Boolean(n&&(itemOf(sid)?.parentScale===null||Number(shownLook(n,screen,"rotateX")??0)||Number(shownLook(n,screen,"rotateY")??0)||movementOf(n,screen)!=="free"||scroll?.x||scroll?.y));};
  const needsPlane=(sid:string)=>needsPlaneMove(sid)||Boolean(nodeOf(sid)&&Object.keys(effectiveConstraints(nodeOf(sid)!,screen)).length);
  const holderScaleOf = (sid: string) => {
    const it = itemOf(sid);
    if (it?.innerScale === null || it?.parentScale === null) return null;
    return it?.innerScale ?? parentScaleOf(sid) * Number(shownLook(nodeOf(sid)!, screen, "scale") ?? 1);
  };
  /** Why an element's measured plane can't be used to move it (null = it can). */
  const planeTrouble = (sid: string): string | null => {
    const frame = planeOf(sid), holder = parentPlaneOf(sid);
    return planeTroubleOf(itemOf(sid)?.geometry, Boolean(frame && inverse3(frame.matrix)), Boolean(holder && inverse3(holder.matrix)));
  };
  /** Still movable by its plain box (dragPlan.ts boxMovable): flat, under holders the shop knows the scale of. */
  const movableByBox = (sid: string) => {
    const n = nodeOf(sid), parentId = index?.nodes.get(sid)?.parentId;
    const it = itemOf(sid);
    // Not turned: its width on the page must be what its own width and the known scales give.
    const drawn = n && it?.size && !Number(shownLook(n, screen, "rotateZ") ?? 0) ? { seen: it.rect.w, own: it.size.w, scale: Number(shownLook(n, screen, "scale") ?? 1) } : null;
    return Boolean(n && boxMovable(it?.parentScale, Boolean(Number(shownLook(n, screen, "rotateX") ?? 0) || Number(shownLook(n, screen, "rotateY") ?? 0)), holderOf(sid) ?? (parentId ? holdsOf(parentId) : null), drawn));
  };
  const directGeometrySafe = (sid: string) => {
    const n = nodeOf(sid);
    // Measured as a plane: moved by it. Not measurable (something was still moving, a holder with a perspective
    // of its own…): it is still moved by its plain box when that is right for it, so it is never just stuck.
    if (itemOf(sid)?.geometry) return Boolean(n) && (planeTrouble(sid) === null || movableByBox(sid));
    return Boolean(n && itemOf(sid)?.parentScale !== null && !Number(shownLook(n, screen, "rotateX") ?? 0) && !Number(shownLook(n, screen, "rotateY") ?? 0));
  };
  /** Puts an element that can't be moved back in its rows: its free place, its moves and its turns taken off, on every screen. */
  const backInRows = (node: PagesAPI.PageTreeNode) => {
    const styles = (node.style ?? {}) as Record<string, Record<string, unknown> | undefined>;
    const keys = ["layer", "moveX", "moveY", "rotateX", "rotateY", "rotateZ", "scale"];
    const ops = (Object.keys(styles) as PagesAPI.TreeScreen[]).filter((sc) => keys.some((k) => styles[sc]?.[k] !== undefined)).map((sc) => styleOp(node, sc, Object.fromEntries(keys.map((k) => [k, null]))));
    if (ops.length) void change(say("رجّعه لمكانه بالصف|Back in its rows|חזרה לשורות"), ops);
  };
  const handleGeometry=(node:PagesAPI.PageTreeNode)=>{
    if(!needsPlane(node.id))return undefined;
    const frame=planeOf(node.id),holder=parentPlaneOf(node.id);if(!frame||!holder)return undefined;
    const look={...effectiveLook(node,screen),constraints:effectiveConstraints(node,screen)};
    return {plane:frame,resize:(handle:import("./handles").Handle,delta:Pt,keep:boolean)=>planeResizePatch(frame,holder,look,handle,delta,{rtl,keep,scaleContents:scaleContents&&Boolean(node.children?.length)})};
  };
  const setSizeConstraints=(node:PagesAPI.PageTreeNode,value:SizeConstraints)=>{
    const styles=node.style as Record<string,Record<string,unknown>>|undefined;
    const next={...node,style:{...styles,[screen]:{...styles?.[screen],constraints:value}}};
    const effective=effectiveConstraints(next,screen),size=itemOf(node.id)?.geometry?.plane??itemOf(node.id)?.size;
    const solved=constrainSize(size?.w??100,size?.h??100,effective);
    if(!solved||!validResponsiveConstraints(next)){toast.error(tr("حدود الحجم والنسبة متعارضة. عدّل الحدود لتسمح بحجم صالح.","The size limits and ratio conflict. Adjust them to allow a valid size."));return;}
    const patch:Record<string,unknown>={constraints:Object.keys(value).length?value:null};
    if(effective.aspectRatio!==undefined&&size&&(Math.abs(size.w-solved.w)>1e-5||Math.abs(size.h-solved.h)>1e-5))Object.assign(patch,{width:`${Number(solved.w.toFixed(6))}px`,height:`${Number(solved.h.toFixed(6))}px`,maxWidth:`${Number(solved.w.toFixed(6))}px`,minHeight:"0px"});
    void change(tr("حدود الحجم","Size limits"),[styleOp(node,screen,patch)]);
  };
  const applyFixedGap=(axis:"x"|"y")=>{
    const first=chosen[0],parentId=index?.nodes.get(first)?.parentId,holder=first?parentPlaneOf(first):null,inv=holder&&inverse3(holder.matrix);
    if(!holder||!inv||chosen.some(id=>index?.nodes.get(id)?.parentId!==parentId)){toast.error(tr("اختار عناصر من نفس الحاوية لتوزيع المسافات.","Select objects in the same container to set their spacing."));return;}
    const items=chosen.map(id=>{const node=nodeOf(id),frame=planeOf(id);const points=frame&&planeQuad(multiply3(inv,frame.matrix),frame);return node&&frame&&points?{node,frame,box:boundsOfQuad(points)}:null;});
    if(items.some(item=>!item?.box))return;
    const boxes=items.map(item=>item!.box!),solved=spaceBoxes(boxes,axis,fixedGap,{x:0,y:0,w:holder.w,h:holder.h});
    if(!solved){toast.error(tr("المسافة المطلوبة لا تتسع داخل الحاوية.","The requested spacing does not fit inside the container."));return;}
    const changes=items.map((item,i)=>planeMoveLocalPatch(item!.frame,holder,effectiveLook(item!.node,screen),{x:solved[i].x-boxes[i].x,y:solved[i].y-boxes[i].y},rtl,!placedOn(item!.node,screen)));
    if(changes.some(item=>!item))return;
    void change(tr("مسافة ثابتة","Fixed spacing"),[...(parentId?pinHolder(parentId):[]),...items.map((item,i)=>styleOp(item!.node,screen,changes[i]!.patch))]);
  };
  const clearGeometry = () => send({ type: "previewGeometry", nodes: null });
  const pinHolder = (parentId: string): PagesAPI.PageDraftOp[] => {
    const parent = nodeOf(parentId), size = sizeOf(parentId);
    return parent && size && isFree(parent.type) ? [styleOp(parent, screen, { minHeight: `${Math.min(9999, Math.ceil(size.h / zoom))}px` })] : [];
  };
  const previewGeometry = (ops: PagesAPI.PageDraftOp[]) => {
    const nodes = ops.flatMap(op => {
      if (op.op !== "setStyle" || !op.style) return [];
      const node = nodeOf(op.nodeId);
      return node ? [{ id: node.id, type: node.type, props: {}, style: { base: { ...effectiveLook(node, screen), ...op.style } } }] : [];
    });
    send({ type: "previewGeometry", nodes });
  };
  const resizeOps = (node: PagesAPI.PageTreeNode, w: number | null, h: number | null, change: ResizeChange) => {
    const parentId = index?.nodes.get(node.id)?.parentId;
    if(change.plane)return [...(!placedOn(node,screen)&&parentId&&!(scaleContents&&node.children?.length)?pinHolder(parentId):[]),styleOp(node,screen,change.plane.patch)];
    const holder = holderOf(node.id) ?? (parentId ? holdsOf(parentId) : null);
    const size = sizeOf(node.id) ?? { w: change.start.w, h: change.start.h };
    const group = scaleContents && Boolean(node.children?.length) && change.frame;
    // Group scaling preserves its original layout context, including auto and %
    // dimensions. An element in its holder's rows is sized where it is (its own
    // offset keeps the side not dragged still), as it is moved (keepsRow): taking
    // it out of the rows to size it made its neighbours close up under it.
    const free = Boolean(placedOn(node, screen));
    const patch = group
      ? scaleContentsPatch(node, screen, change.start, change.box, size, group.current.w / group.start.w, zoom, parentScaleOf(node.id))
      : resizePatch(node, screen, change.start, change.box, size, w, h, holder, zoom, rtl, free, parentScaleOf(node.id), free ? undefined : flowAnchor(node.id, change.start));
    return patch ? [styleOp(node, screen, patch)] : [];
  };
  /** How its holder places a flow element again at a new size (canvasManipulation.ts flowAnchorOf). */
  const flowAnchor = (sid: string, seen: Box): Pt => {
    const parentId = index?.nodes.get(sid)?.parentId ?? null, n = nodeOf(sid), parent = parentId ? nodeOf(parentId) : undefined;
    const holder = parentId ? holdsOf(parentId) : null;
    if (!n || !parent || !holder || !index) return { x: 0, y: 0 };
    const flow = (index.nodes.get(parentId!)?.children ?? []).filter((c) => { const m = nodeOf(c); return Boolean(m && !placedOn(m, screen) && shapeOf(c)); });
    // Where its holder lays it out: its own offset taken off.
    const unit = zoom * parentScaleOf(sid);
    const laid = { ...seen, x: seen.x - lookNum(n, "moveX", 0) * unit, y: seen.y - lookNum(n, "moveY", 0) * unit };
    return flowAnchorOf({ seen: laid, holder, row: shownLook(parent, screen, "direction") === "row", justify: shownLook(parent, screen, "justify"), align: shownLook(n, screen, "self") ?? shownLook(parent, screen, "align"), at: flow.indexOf(sid), count: flow.length, rtl });
  };
  const lookNum = (n: PagesAPI.PageTreeNode, key: string, or: number) => {
    const v = Number(shownLook(n, screen, key));
    return Number.isFinite(v) ? v : or;
  };
  /** An element as what collides: its box turned by its own turn, cut to its shape. */
  const bodyFor = (sid: string): Body | null => {
    const s = shapeOf(sid);
    const n = nodeOf(sid);
    if (!s || !n) return null;
    if(needsPlane(sid)&&s.outline)return {kind:"poly",pts:s.outline};
    const k = lookNum(n, "scale", 1) * parentScaleOf(sid);
    const size = sizeOf(sid);
    const shape = shownLook(n, screen, "shape");
    return bodyOf(turnedOf(s.box, lookNum(n, "rotateZ", 0), size ? { w: size.w * k, h: size.h * k } : null), typeof shape === "string" ? shape : null);
  };
  /** The box the shop places a freely placed element by, from where it's seen (less its own move, at its own size). */
  const placeBoxOf = (sid: string, seen: Box) => {
    const n = nodeOf(sid);
    const size = sizeOf(sid);
    return n && size ? placementBox(n, screen, seen, size, zoom, parentScaleOf(sid)) ?? seen : seen;
  };
  /** The frame shows an element moved by `by` (screen pixels) on top of its own move, before anything is saved. */
  const previewMove = (sid: string, by: Pt) => {
    const n = nodeOf(sid);
    if (!n) return;
    const r = (v: number) => Math.round(Math.max(-9999, Math.min(9999, v)) * 10) / 10;
    const unit = zoom * parentScaleOf(sid);
    send({ type: "previewLook", nodeId: sid, vars: { "--pt-x": `${r(lookNum(n, "moveX", 0) + by.x / unit)}px`, "--pt-y": `${r(lookNum(n, "moveY", 0) + by.y / unit)}px` } });
  };
  /**
   * Moved freely but kept in its holder's rows (free move, not placed by % over its holder): it goes by its own
   * offset, as the arrow keys move it, so what stands beside it in the rows stays where it is and it keeps its own
   * size. Taking it out of the rows made its neighbours close up under it (a header's search jumped into the
   * menu's place when the menu was moved) and froze its size (a link added to the menu then spilled out of it).
   */
  const keepsRow = (sid: string) => {
    const n = nodeOf(sid);
    return Boolean(n && canvasMode === "free" && !placedOn(n, screen));
  };
  /** Its own offset (page px) after a move by `by` screen pixels, for one that keeps its place in the rows. */
  const rowOffset = (sid: string, by: Pt): Pt | null => {
    const n = nodeOf(sid);
    const unit = zoom * parentScaleOf(sid);
    if (!n || !(unit > 0)) return null;
    const r = (v: number) => Math.round(Math.max(-9999, Math.min(9999, v)) * 10) / 10;
    return { x: r(lookNum(n, "moveX", 0) + by.x / unit), y: r(lookNum(n, "moveY", 0) + by.y / unit) };
  };
  /** A drag of what's placed freely: the grabbed one and those selected with it in the same holder, and what's beside them. */
  const freeDragOf = (grab: string, group: string[]): FreeDrag | undefined => {
    const n = nodeOf(grab);
    const parentId = index?.nodes.get(grab)?.parentId;
    const holder = holderOf(grab) ?? (canvasMode === "free" && parentId ? holdsOf(parentId) : null);
    const own = shapeOf(grab);
    if (!n || !holder || !own || !directGeometrySafe(grab) || !placedOn(n, screen) && canvasMode !== "free") return undefined;
    const ids = group.filter((x) => {
      const m = nodeOf(x);
      return Boolean(m && directGeometrySafe(x) && (canvasMode === "free" || placedOn(m, screen)) && shapeOf(x)?.parentId === own.parentId);
    });
    const start = ids.length > 1 ? around(ids.map((x) => shapeOf(x)!.box)) : own.box;
    const body = ids.length > 1 ? boxBody(start) : bodyFor(grab) ?? boxBody(start);
    const beside = shapes
      .filter((x) => x.parentId === own.parentId && !ids.includes(x.id) && x.box.w > 0 && x.box.h > 0 && index?.nodes.has(x.id))
      .map((x) => {
        const m = nodeOf(x.id);
        return { id: x.id, box: x.box, body: bodyFor(x.id) ?? boxBody(x.box), push: Boolean(m && directGeometrySafe(x.id) && isFree(m.type) && placedOn(m, screen) && !lockedIn.has(x.id)) };
      });
    return startFreeDrag(ids.length ? ids : [grab], start, body, holder, beside);
  };
  const analyticDragOf=(grab:string,ids:string[],point:Pt):Down["analytic"]=>{
    if(!ids.some(needsPlaneMove))return undefined;
    const holder=parentPlaneOf(grab),inv=holder&&inverse3(holder.matrix);if(!holder||!inv)return undefined;
    const parentId=index?.nodes.get(grab)?.parentId;
    const snapshot=(id:string):PlaneItem|null=>{const n=nodeOf(id),frame=planeOf(id),parent=index?.nodes.get(id)?.parentId;return n&&frame&&parent?{id,frame,look:effectiveLook(n,screen),parentId:parent,free:Boolean(placedOn(n,screen))}:null;};
    const items=ids.map(snapshot);if(items.some(item=>!item))return undefined;
    const selectedItems=items as PlaneItem[];
    const modes=selectedItems.map(item=>movementOf(nodeOf(item.id)!,screen));
    if(modes.includes("horizontal")&&modes.includes("vertical"))return undefined;
    const movement=modes.includes("horizontal")?"horizontal":modes.includes("vertical")?"vertical":modes.includes("both")?"both":"free";
    const peers=(index?.nodes.get(parentId??"")?.children??[]).filter(id=>!ids.includes(id)).map(snapshot).filter((item):item is PlaneItem=>Boolean(item));
    let frame=selectedItems[0].frame,look=selectedItems[0].look;
    if(items.length>1){
      const points=selectedItems.flatMap(item=>planeQuad(multiply3(inv,item.frame.matrix),item.frame)??[]),bounds=boundsOfQuad(points);if(!bounds)return undefined;
      frame={w:bounds.w,h:bounds.h,matrix:multiply3(holder.matrix,[1,0,bounds.x,0,1,bounds.y,0,0,1])};look={};
    }
    const drag=startPlaneDrag(frame,holder,look,rtl,point,peers.map(item=>({id:item.id,frame:item.frame,push:item.free&&!lockedIn.has(item.id)&&movementOf(nodeOf(item.id)!,screen)==="free"})));
    return drag?{drag,holder,items:selectedItems,peers,movement}:undefined;
  };
  /** Out of its holder, over another place that takes what's dragged: that place, and the box it'd be placed in. */
  const intoAt = (p: Pt, f: FreeDrag): { id: string; box: Box } | null => {
    if (!index || !inFrame(p)) return null;
    const target = pickCanvasContainer(index, grid.near(p), p, f.ids, index.nodes.get(f.ids[0])?.parentId ?? null, lockedIn);
    if (!target || holderScaleOf(target) === null) return null;
    const kid = index.nodes.get(target)!.children.find(c => nodeOf(c) && placedOn(nodeOf(c)!, screen) && holderOf(c));
    const box = (kid ? holderOf(kid) : null) ?? holdsOf(target);
    const scale = holderScaleOf(target)!;
    const fits = box && f.ids.every(id => {
      const node = nodeOf(id), size = sizeOf(id), shape = shapeOf(id);
      return node && size && shape && transferPatch(node, screen, shape.box, box, size, zoom, rtl, parentScaleOf(id), scale);
    });
    return box && fits ? { id: target, box } : null;
  };
  /** One step of a free drag: snapped, stopped or pushing, kept inside, or over another place it'd go into. */
  const moveFree = (d: Down, p: Pt, e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => {
    if(d.analytic){
      const context=d.analytic,drag=context.drag;
      const before={last:{...drag.last},pushed:new Map(drag.pushed),snapMemory:structuredClone(drag.snapMemory)};
      const step=stepPlaneDrag(drag,{x:p.x-d.p.x,y:p.y-d.p.y},{straight:e.shiftKey,loose:e.ctrlKey||e.metaKey},dragPrefs,context.movement);
      if(!step)return;
      const changed=context.items.map(item=>({item,change:planeMoveLocalPatch(item.frame,context.holder,item.look,step.delta,rtl,!item.free)}));
      const pushed=context.peers.filter(item=>step.pushed.has(item.id)).map(item=>({item,change:planeMoveLocalPatch(item.frame,context.holder,item.look,step.pushed.get(item.id)!,rtl,false)}));
      if([...changed,...pushed].some(item=>!item.change)){Object.assign(drag,before);return;}
      const pins=[...new Set(context.items.filter(item=>!item.free).map(item=>item.parentId))].flatMap(pinHolder);
      context.ops=[...pins,...[...changed,...pushed].map(({item,change})=>styleOp(nodeOf(item.id)!,screen,change!.patch))];
      d.shown=step.delta;d.into=null;
      setGuides(step.guides);setDragView({pushed:[],touching:step.touching,marks:step.marks,into:null});
      const box=boundsOfQuad(changed.flatMap(item=>item.change!.quad));
      if(box)setPlacing({id:d.grab!,box,...placeFor(box,d.free!.holder,"top-start",rtl)});
      previewGeometry(context.ops);return;
    }
    const f = d.free!;
    const n = nodeOf(d.grab);
    const start = d.grab ? d.starts.get(d.grab) : undefined;
    if (!n || !start) return;
    const into = intoAt(p, f);
    let by: Pt;
    if (into) {
      // Going into another place: it follows the pointer, and what it pushed goes back.
      const raw = { x: p.x - d.p.x, y: p.y - d.p.y };
      by = e.shiftKey ? lockAxis(raw) : raw;
      setGuides([]);
      setDragView({ pushed: [], touching: [], marks: [], into });
      for (const x of f.pushed.keys()) previewMove(x, { x: 0, y: 0 });
    } else {
      const step = stepFreeDrag(f, { x: p.x - d.p.x, y: p.y - d.p.y }, { straight: e.shiftKey, loose: e.ctrlKey || e.metaKey }, dragPrefs);
      by = step.d;
      setGuides(step.guides);
      setDragView({
        pushed: [...step.pushed]
          .filter(([, v]) => Math.hypot(v.x, v.y) > 0.5)
          .map(([id, v]) => {
            const b = f.beside.find((x) => x.id === id)!.box;
            return { id, box: { ...b, x: b.x + v.x, y: b.y + v.y } };
          }),
        touching: step.touching,
        // Equal gaps when it snapped to them, else how far it is from what's around it.
        marks: step.marks.length ? step.marks : distancesAround(step.box, f.holder, f.beside.map((b) => { const v = step.pushed.get(b.id); return v ? { ...b.box, x: b.box.x + v.x, y: b.box.y + v.y } : b.box; })),
        into: null,
      });
      for (const [x, v] of step.pushed) previewMove(x, v);
    }
    d.shown = by;
    d.into = into;
    const lead = { ...start, x: start.x + by.x, y: start.y + by.y };
    const box = f.ids.length > 1 ? { ...f.start, x: f.start.x + by.x, y: f.start.y + by.y } : lead;
    // Asked to go a way it can't, because it fills its holder and is kept inside it: said beside it (not a silent stop).
    const held = into ? null : heldAxis(f, { x: p.x - d.p.x, y: p.y - d.p.y }, by, dragPrefs);
    const offset = !into && keepsRow(n.id) ? rowOffset(n.id, by) : null;
    setPlacing({ id: n.id, box, ...placeFor(placeBoxOf(n.id, lead), into?.box ?? f.holder, placedOn(n, screen)?.anchor ?? "center", rtl), ...(held ? { held } : {}), ...(offset ? { offset } : {}) });
    const preview: PagesAPI.PageDraftOp[] = [];
    for (const x of f.ids) {
      const moving = nodeOf(x), startBox = d.starts.get(x), measured = sizeOf(x);
      // In its holder's rows it is shown moved by its own offset: nothing beside it moves (keepsRow).
      if (moving && keepsRow(x)) { previewMove(x, by); continue; }
      if (!moving || !startBox || !measured) continue;
      const parentId = index?.nodes.get(x)?.parentId;
      if (!placedOn(moving, screen) && parentId) preview.push(...pinHolder(parentId));
      const seen = into ? startBox : { ...startBox, x: startBox.x + by.x, y: startBox.y + by.y };
      const patch = placementPatch(moving, screen, seen, f.holder, measured, zoom, rtl, !placedOn(moving, screen), parentScaleOf(x));
      if (patch) preview.push(styleOp(moving, screen, patch));
      previewMove(x, into ? by : { x: 0, y: 0 });
    }
    previewGeometry(preview);
  };
  /** A drag let go of or given up: the frame shows things where they are again. */
  const unpreview = (d: Down) => {
    if (d.partMove) send({ type: "previewLook", target: d.partMove.target, vars: null });
    if(d.analytic)return;
    for (const x of [...(d.free?.ids ?? []), ...(d.free?.pushed.keys() ?? [])]) previewMove(x, { x: 0, y: 0 });
  };
  const cancelDrag = () => {
    if(nudging.current.planes){window.clearTimeout(nudging.current.timer);nudging.current={dx:0,dy:0,timer:0};}
    const d = down.current;
    down.current = null;
    if (d) unpreview(d);
    clearGeometry();
    setDrop(null);
    setPlacing(null);
    setDragView(null);
    setGuides([]);
  };
  useEffect(()=>()=>{
    window.dispatchEvent(new Event("studio-cancel-geometry"));
    if(!down.current?.panning)cancelDrag();
  },[device,src,zoom]);
  // An element with words: the shop is asked what they are drawn in and on, when it is picked and again after
  // each change the page shows (its contrast note is about the page as it is now).
  const inkFor = selected && WRITABLE.has(nodeOf(selected)?.type ?? "") ? selected : null;
  useEffect(() => {
    if (!inkFor) { setInk(null); return; }
    send({ type: "inkOf", nodeId: inkFor });
  }, [inkFor, send, layout?.viewVersion, draftQ.data?.draft?.rev, screen]);
  /** While something is held at the frame's top or bottom edge, the page scrolls by itself (it stops by itself too). */
  const edgeTimer = useRef(0);
  const edgeNow = useRef({ zoom, pan, canvas, layout, frame: { w: dev.w, h: dev.h } });
  edgeNow.current = { zoom, pan, canvas, layout, frame: { w: dev.w, h: dev.h } };
  const edgeScrolling = () => {
    if (edgeTimer.current) return;
    edgeTimer.current = window.setInterval(() => {
      const d = down.current;
      if (!d?.grab || !d.moved || !d.edge || (!d.edge.x && !d.edge.y)) { window.clearInterval(edgeTimer.current); edgeTimer.current = 0; return; }
      // As the wheel does: the page scrolls as far as it goes, then the canvas moves until the frame's hidden
      // edge on that side shows. Sideways the page doesn't scroll, so it is the canvas that moves.
      const v = edgeNow.current;
      const step = wheelOver(d.edge, { zoom: v.zoom, pan: v.pan }, v.frame, v.canvas, v.layout);
      if (step.scroll.x || step.scroll.y) send({ type: "scrollBy", dx: step.scroll.x, dy: step.scroll.y });
      if (step.pan.x || step.pan.y) { homeView.current = null; setPan((was) => ({ x: was.x + step.pan.x, y: was.y + step.pan.y })); }
    }, 24);
  };
  useEffect(() => () => window.clearInterval(edgeTimer.current), []);
  // The page scrolled or the canvas moved under a drag (the wheel, or the edge above): the drag goes with what
  // it is over, so the element stays under the pointer, and where it would land is worked out again from where
  // the pointer is.
  const scrolledX = layout?.scroll.x, scrolledY = layout?.scroll.y;
  useEffect(() => {
    const d = down.current;
    if (!d?.scroll || !d.panAt || scrolledX === undefined || scrolledY === undefined) return;
    const by = { x: (d.scroll.x - scrolledX) * zoom + pan.x - d.panAt.x, y: (d.scroll.y - scrolledY) * zoom + pan.y - d.panAt.y };
    if (!by.x && !by.y) return;
    d.scroll = { x: scrolledX, y: scrolledY };
    d.panAt = { ...pan };
    if (!d.grab || !d.moved || d.analytic || d.partMove) return;
    d.p = { x: d.p.x + by.x, y: d.p.y + by.y };
    if (d.free) {
      d.starts = new Map([...d.starts].map(([id, b]) => [id, { ...b, x: b.x + by.x, y: b.y + by.y }]));
      shiftFreeDrag(d.free, by);
      if (d.at) moveFree(d, d.at, d.keys ?? { shiftKey: false, ctrlKey: false, metaKey: false });
    } else if (d.at) {
      const n = nodeOf(d.grab);
      setDrop(n ? dropAt(d.at, n, d.group) : null);
    }
  }, [scrolledX, scrolledY, pan.x, pan.y]);
  useEffect(()=>()=>{
    const queued=nudging.current;
    if(queued.planes){window.clearTimeout(queued.timer);nudging.current={dx:0,dy:0,timer:0};clearGeometry();}
  },[selected,more,draftQ.data?.draft?.rev,layout?.viewVersion]);
  /**
   * Lets go of a free drag: each one's place saved for this screen (in its new place when it went
   * into one, its coordinates turned into that place's), and where what it pushed went. With
   * `copy` the originals stay and copies go there. One step to undo.
   */
  const dropFree = (d: Down, copy: boolean) => {
    if(d.analytic){
      const context=d.analytic,ops=context.ops??[];
      if(!ops.length||!d.shown||Math.hypot(d.shown.x,d.shown.y)<1e-6){clearGeometry();return;}
      if(copy){
        const ids=makeIds();let first:string|undefined;
        const copies=context.items.flatMap(item=>{
          const op=ops.find(op=>op.op==="setStyle"&&op.nodeId===item.id),node=nodeOf(item.id);if(!op||op.op!=="setStyle"||!node||!index)return [];
          const c=copyOf(node,ids),styles=c.style as Record<string,Record<string,unknown>>|undefined;
          c.style={...styles,[screen]:{...styles?.[screen],...op.style}};first??=c.id;
          return [{op:"insert" as const,parentId:item.parentId,index:index.nodes.get(item.parentId)!.children.indexOf(item.id)+1,node:c}];
        });
        void change(tr("نسخة","Copy"),copies,first).finally(clearGeometry);
      }else void change(tr("المكان","Place"),ops).finally(clearGeometry);
      return;
    }
    const f = d.free!;
    const by = d.shown ?? { x: 0, y: 0 };
    const into = d.into ?? null;
    if (!index || (!into && Math.hypot(by.x, by.y) < 0.5)) { clearGeometry(); return unpreview(d); }
    const ids = makeIds();
    const ops: PagesAPI.PageDraftOp[] = [];
    const holder = into?.box ?? f.holder;
    const order = inTreeOrder(index, f.ids);
    let first: string | null = null;
    let added = 0;
    // Moved in its holder's rows: its own offset is saved (keepsRow), and the frame's preview of it is let go after.
    let inRows = false;
    // Copies beside their originals go in from the last, so the places counted stay right.
    for (const x of copy && !into ? [...order].reverse() : order) {
      const n = nodeOf(x);
      const s = d.starts.get(x);
      const was = n ? placedOn(n, screen) : null;
      const parentId = index.nodes.get(x)?.parentId;
      if (!n || !s || !parentId) continue;
      if (!into && !copy && keepsRow(x)) {
        const offset = rowOffset(x, by);
        if (offset) { ops.push(styleOp(n, screen, { moveX: offset.x || null, moveY: offset.y || null })); inRows = true; }
        continue;
      }
      const measured = sizeOf(x) ?? { w: s.w, h: s.h };
      const sourceScale = parentScaleOf(x), targetScale = into ? holderScaleOf(into.id) ?? sourceScale : sourceScale;
      const seen = { ...s, x: s.x + by.x, y: s.y + by.y };
      const patch = into ? transferPatch(n, screen, seen, holder, measured, zoom, rtl, sourceScale, targetScale) : placementPatch(n, screen, seen, holder, measured, zoom, rtl, !was, sourceScale);
      if (!patch) continue;
      if (!was) ops.push(...pinHolder(parentId));
      if (copy) {
        const c = copyOf(n, ids);
        const style = (c.style ?? {}) as Record<string, Record<string, unknown> | undefined>;
        const node = { ...c, style: { ...style, [screen]: { ...(style[screen] ?? {}), ...patch } } } as PagesAPI.PageTreeNode;
        const at = into ? index.nodes.get(into.id)!.children.length + added++ : index.nodes.get(parentId)!.children.indexOf(x) + 1;
        ops.push({ op: "insert", parentId: into?.id ?? parentId, index: at, node });
        first ??= c.id;
      } else {
        if (into) ops.push({ op: "move", nodeId: x, parentId: into.id, index: index.nodes.get(into.id)!.children.length + added++ });
        ops.push(styleOp(n, screen, patch));
      }
    }
    // What it pushed stays where it went (not when it went into another place).
    if (!into)
      for (const [x, v] of f.pushed) {
        const n = nodeOf(x);
        const was = n ? placedOn(n, screen) : null;
        const b = f.beside.find((y) => y.id === x)?.box;
        if (!n || !was || !b || Math.hypot(v.x, v.y) < 0.5) continue;
        ops.push(styleOp(n, screen, { layer: { ...was, ...placeFor(placeBoxOf(x, { ...b, x: b.x + v.x, y: b.y + v.y }), f.holder, was.anchor ?? "center", rtl) } }));
      }
    if (!ops.length) { clearGeometry(); return unpreview(d); }
    void change(copy ? tr("نسخة", "Copy") : into ? tr("نقل لجوّا", "Move into") : tr("المكان", "Place"), ops, first ?? undefined).finally(() => {
      unpreview(d); clearGeometry();
      // Its offset is saved and drawn by the page now: what the drag showed is let go (it would hold the old one).
      if (inRows) send({ type: "previewLook", nodeId: d.grab!, vars: null });
      // Into another part: the view comes to that part, so where it landed is in sight.
      if (into && dragPrefs.follow) frameOnPart(into.id);
    });
  };
  /** Lets go in the flow: what's dragged (with what's selected with it) goes to the place shown, or a copy of it with `copy`. */
  const dropFlow = (d: Down, t: Drop, copy: boolean) => {
    if (!index) return;
    const moving = inTreeOrder(index, d.group.filter((x) => index.nodes.has(x) && canHold(index, t.parentId, nodeOf(x)!)));
    if (!moving.length) return;
    if (copy) {
      // t.index is counted without what's dragged; the originals stay, so it's counted with them here.
      const kids = index.nodes.get(t.parentId)?.children ?? [];
      const without = kids.filter((c) => !moving.includes(c));
      const before = t.index > 0 ? without[Math.min(t.index, without.length) - 1] : null;
      const at = before ? kids.indexOf(before) + 1 : 0;
      const ids = makeIds();
      const copies = moving.map((x) => copyOf(nodeOf(x)!, ids));
      return void change(tr("نسخة", "Copy"), copies.map((node, i) => ({ op: "insert" as const, parentId: t.parentId, index: at + i, node })), copies[0].id);
    }
    // Into another part: the view comes to that part (as when it is placed freely).
    if (dragPrefs.follow && t.parentId !== index.root && moving.some((x) => index.nodes.get(x)?.parentId !== t.parentId)) frameOnPart(t.parentId);
    if (moving.length === 1) return moveTo(moving[0], t);
    const ops = moveAllOps((x) => index.nodes.get(x)?.children ?? [], (x) => index.nodes.get(x)?.parentId ?? null, moving, t);
    if (ops.length) void change(tr("نقل", "Move"), ops, d.grab);
  };
  const toggleLive = () => {
    const on = !motionLive;
    setMotionLive(on);
    send({ type: "motionLive", on });
  };

  const dragged = useRef<string | null>(null);

  /** A shared style's panels: like an element's, with its states and screens; each change saves the styles' draft. */
  const siteInspector = () => {
    const s = siteOpen;
    if (!s) return null;
    const vnode = styleNode(s);
    const onOps = (_label: string, ops: PagesAPI.PageDraftOp[]) => void ss.save(withOps(ss.styles, s.id, ops));
    const wordy = vnode.type === "heading" || vnode.type === "text";
    return (
      <div className="space-y-3" data-testid="studio-site-editor" data-style={s.id}>
        <SiteStyleHead s={s} ss={ss} onGone={() => setSiteSel(null)} />
        <StatesBar node={vnode} state={styleState} onState={setStyleState} />
        {styleState !== "normal" ? (
          stateLooks(vnode, styleState, onOps, wordy)
        ) : (
          <>
            {wordy ? <TextStylePanel node={vnode} screen={screen} busy={ss.busy} onOps={onOps} /> : null}
            {wordy ? <TypeMorePanel node={vnode} screen={screen} busy={ss.busy} onOps={onOps} /> : null}
            {vnode.type === "button" ? (
              <>
                <ButtonStylePanel node={vnode} screen={screen} busy={ss.busy} onOps={onOps} />
                <TextStylePanel node={vnode} screen={screen} busy={ss.busy} onOps={onOps} only={["font", "size", "weight", "letters"]} />
              </>
            ) : null}
            <BoxPanel node={vnode} screen={screen} busy={ss.busy} onOps={onOps} skip={boxSkip(vnode.type)} />
            {vnode.type === "section" ? <PadPanel node={vnode} screen={screen} busy={ss.busy} onOps={onOps} /> : null}
            <FiltersPanel node={vnode} screen={screen} busy={ss.busy} onOps={onOps} />
            <LookPanel node={vnode} screen={screen} busy={ss.busy} limited onOps={onOps} onPreview={() => undefined} />
          </>
        )}
      </div>
    );
  };
  /** The opened element's own editor (focus mode), or that of what's chosen inside it. */
  const focusInspector = () => {
    if (!focus || !index) return null;
    const n = nodeOf(focus.id);
    if (!n) return null;
    const inside = selected && selected !== focus.id && focusTrail(index, focus.id, selected) ? nodeOf(selected) : undefined;
    const target = inside ?? n;
    const g = focusGroup(target);
    // The part as the drawing has it now (a circle turned into a path is named a path).
    const part = target.id === focus.id && focus.part ? focusParts(target, index).find((x) => x.id === focus.part!.id) ?? focus.part : null;
    const onOps = (l: string, ops: PagesAPI.PageDraftOp[]) => void change(l, ops);
    return (
      <div className="space-y-3" data-testid="studio-focus-panel" data-group={g} data-node={target.id}>
        <div>
          <div className="text-[11px] text-white/45">{focusTitle(g)}</div>
          <div className="text-base font-semibold">{label(target.id)}</div>
        </div>
        <PerfPanel key={`perf:${target.id}`} node={target} busy={busy} onOps={onOps} />
        {part && g === "svg" ? (
          <SvgPartPanel
            key={`${target.id}:${part.id}`} node={target} part={part} busy={busy} onOps={onOps}
            info={artInfo?.nodeId === target.id ? artInfo.parts.find((x) => x.id === part.id) : undefined}
            onTry={() => send({ type: "motionMorph", nodeId: target.id })}
          />
        ) : null}
        {g === "svg" && !part && (target.props as Record<string, unknown> | undefined)?.morph ? (
          <MorphSettings
            morph={(target.props as Record<string, unknown>).morph as Morph} busy={busy}
            onTry={() => send({ type: "motionMorph", nodeId: target.id })}
            onSave={(m) => onOps(say("التحوّل|The morph|ההתמרה"), [{ op: "setProps", nodeId: target.id, props: { ...(target.props ?? {}), morph: m ?? undefined } }])}
          />
        ) : null}
        {g === "svg" && !part ? <SvgPanel key={target.id} node={target} lang={shopLang} busy={busy} onOps={onOps} /> : null}
        {WRITABLE.has(target.type) ? (
          <button type="button" className="w-full rounded-lg bg-accent-500 px-3 py-2 text-xs font-medium text-white disabled:opacity-40" disabled={Boolean(editing) || busy} onClick={() => startText(target.id)} data-testid="studio-focus-write">
            {say("اكتب بالصفحة مع تنسيق|Write on the page with formatting|כתיבה בעמוד עם עיצוב")}
          </button>
        ) : null}
        {EDITABLE.has(target.type) ? <ContentPanel node={target} lang={shopLang} busy={busy} onOps={onOps} /> : null}
        {target.type === "lib" && !part ? <LibraryPiecePanel key={`lib:${target.id}`} node={target} lang={shopLang} busy={busy} onOps={onOps} /> : null}
        {target.type === "heading" || target.type === "text" ? <CurvePanel node={target} busy={busy} onOps={onOps} /> : null}
        {target.type === "slider" && part && /^slide-\d+$/.test(part.id) ? (
          <SlidePanel key={`${target.id}:${part.id}`} node={target} index={Number(part.id.slice(6))} lang={shopLang} busy={busy} onOps={onOps} onShow={(i) => send({ type: "slideTo", nodeId: target.id, i })} />
        ) : null}
        {target.type === "heading" || target.type === "text" ? <TextStylePanel node={target} screen={screen} busy={busy} onOps={onOps} /> : null}
        {target.type === "icon" ? <TextStylePanel node={target} screen={screen} busy={busy} onOps={onOps} only={["iconSize", "size", "color", "align"]} /> : null}
        {target.type === "button" ? <ButtonStylePanel node={target} screen={screen} busy={busy} onOps={onOps} /> : null}
        {target.type === "image" ? (
          <SparklePanel
            node={target} busy={busy} onOps={onOps} finding={sparkleFinding} note={sparkleNote} pen={sparklePen} onPen={setSparklePen}
            chosen={target.id === focus.id ? focus.part?.id ?? null : null}
            onFind={(ask) => {
              const requestId = `sp${++artSeq.current}`;
              setSparkleFinding(true);
              setSparkleNote(null);
              sparkleWait.current = {
                requestId,
                done: (points, problem) => {
                  setSparkleFinding(false);
                  if (!points) {
                    setSparkleNote(problem === "unreadable"
                      ? say("الصورة من مكان ما بيسمح نقرا ألوانها: حط النجوم بالكبس.|This picture comes from a place that doesn't let its colours be read: place the stars with clicks.|לא ניתן לקרוא את התמונה: הצב כוכבים בלחיצות.")
                      : say("ما لقينا الصورة بالصفحة.|The picture wasn't found on the page.|התמונה לא נמצאה בעמוד."));
                    return;
                  }
                  if (!points.length) return setSparkleNote(say("ما لقينا أماكن واضحة. جرّب «الكل» أو بعد أقل.|No clear places found. Try «All» or less space between them.|לא נמצאו מקומות ברורים."));
                  setSparkleNote(`${say("لقينا|Found|נמצאו")} ${points.length}`);
                  const props = (target.props ?? {}) as Record<string, unknown>;
                  void change(say("نجوم براقة|Sparkling stars|כוכבים נוצצים"), [{ op: "setProps", nodeId: target.id, props: { ...props, sparkle: { ...((props.sparkle as Sparkle | undefined) ?? {}), points } } }]);
                },
              };
              send({ type: "sparkleFind", requestId, nodeId: target.id, ...ask });
            }}
          />
        ) : null}
        {target.type === "image" ? (
          <ImageEditPanel
            key={`${target.id}:${String((target.props as Record<string, unknown> | undefined)?.src)}`}
            node={target} busy={busy}
            aspect={imgInfo?.nodeId === target.id && imgInfo.h ? imgInfo.w / imgInfo.h : null}
            onPreview={(css) => send({ type: "previewEdit", nodeId: target.id, ...css })}
            onApply={async (recipe) => {
              const props = (target.props ?? {}) as Record<string, unknown>;
              const from = String((props.edit as { from?: string } | undefined)?.from ?? props.src ?? "");
              try {
                const made = await editImage(from, recipe as Record<string, unknown>);
                await change(say("تعديل الصورة|Edit the picture|עריכת התמונה"), [{ op: "setProps", nodeId: target.id, props: { ...props, src: made.file.url, edit: { from, recipe } } }]);
                send({ type: "previewEdit", nodeId: target.id, filter: "", transform: "", viewBox: "" });
                return null;
              } catch (e) {
                return getApiErrorMessage(e);
              }
            }}
            onUndo={() => {
              const props = (target.props ?? {}) as Record<string, unknown>;
              const from = (props.edit as { from?: string } | undefined)?.from;
              if (from) void change(say("الصورة الأصلية|The original picture|התמונה המקורית"), [{ op: "setProps", nodeId: target.id, props: { ...props, src: from, edit: undefined } }]);
            }}
          />
        ) : null}
        {target.type === "image" || target.type === "video" || target.type === "slider" ? <MediaStylePanel node={target} screen={screen} busy={busy} onOps={onOps} onFindSubject={target.type === "image" ? () => findSubject(target) : undefined} /> : null}
        {target.type === "video" ? (
          <button type="button" className="w-full rounded-lg bg-accent-500 px-3 py-2 text-xs font-medium text-white disabled:opacity-40" disabled={busy} onClick={() => setVideoEditor(true)} data-testid="studio-video-open">
            🎬 {say("افتح محرّر الفيديو (قص، ترتيب، سرعة، كلام، موسيقى)|Open the video editor (cut, order, speed, words, music)|פתח את עורך הווידאו")}
          </button>
        ) : null}
        {target.type === "video" ? <VideoOverlayPanel node={target} screen={screen} busy={busy} onOps={onOps} onPreview={(vars) => send({ type: "previewLook", nodeId: target.id, vars })} /> : null}
        {target.type === "model3d" && part && modelInfo?.nodeId === target.id && modelInfo.parts.find((x) => x.key === part.id) ? (
          <ModelPartPanel key={`${target.id}:${part.id}`} node={target} part={modelInfo.parts.find((x) => x.key === part.id)!} busy={busy} onOps={onOps} />
        ) : null}
        {target.type === "model3d" ? <ModelViewsPanel key={`views:${target.id}`} node={target} busy={busy} onOps={onOps} onPreview={(view) => send({ type: "modelCamera", nodeId: target.id, view })} /> : null}
        {target.type === "model3d" ? <ModelSpotsPanel node={target} lang={shopLang} busy={busy} onOps={onOps} pen={spotPen} onPen={setSpotPen} /> : null}
        {target.type === "model3d" && !part ? <Model3dPanel key={target.id} node={target} lang={shopLang} busy={busy} onOps={onOps} /> : null}
        {target.type === "product360" ? <Product360Panel node={target} lang={shopLang} busy={busy} onOps={onOps} /> : null}
        {target.type === "section" ? <SectionPanel node={target} busy={busy} onOps={onOps} /> : null}
        {target.type === "columns" ? <ColumnsPanel node={target} screen={screen} busy={busy} ids={makeIds} onOps={onOps} /> : null}
        {target.type === "cell" ? <CellPanel node={target} cols={nodeOf(index.nodes.get(target.id)?.parentId) ?? null} busy={busy} onOps={onOps} /> : null}
        {!part ? <BoxPanel node={target} screen={screen} busy={busy} onOps={onOps} skip={boxSkip(target.type)} /> : null}
        <MotionPanel
          node={target}
          busy={busy}
          onOps={(l, ops) => {
            playNext.current = target.id;
            void change(l, ops);
          }}
          onPlay={() => send({ type: "motionPlay", nodeId: target.id })}
        />
        <p className="text-[10px] leading-4 text-white/35">{say("هون إعدادات هالعنصر بس. الباقي (الحركة بالسكرول، الأحداث، الحالات…) من «كل الإعدادات» فوق.|Only this element's own settings are here. The rest (scroll motion, events, states…) is under «All settings» at the top.|כאן רק ההגדרות של הרכיב. השאר (תנועה בגלילה, אירועים, מצבים…) תחת «כל ההגדרות» למעלה.")}</p>
      </div>
    );
  };
  /** Brings a card of the inspector into view once it is drawn (after a group opens, or an element's own editor). */
  const showCard = (card?: string) => {
    if (card) window.setTimeout(() => document.querySelector(`[data-testid="${card}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 350);
  };
  /** Opens a group of the inspector (its tab when one section shows at a time, its heading in the long list). */
  const goGroup = (g: InspectorGroupId, card?: string) => {
    setInspGroup(g);
    setInspOpen(true);
    setFold({ for: selected, open: g });
    if (card) showCard(card);
    else window.setTimeout(() => document.querySelector(`[data-insp-group="${g}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 150);
  };
  /** Asks the shop's frame what a picture's pixels say; null when they can't be read (or no answer comes). */
  const askPicture = (nodeId: string) => new Promise<PictureSensed | null>((resolve) => {
    const requestId = `ps${++artSeq.current}`;
    const timer = window.setTimeout(() => {
      if (senseWait.current?.requestId === requestId) senseWait.current = null;
      resolve(null);
    }, 10000);
    senseWait.current = { requestId, done: (r) => { window.clearTimeout(timer); resolve(r); } };
    send({ type: "pictureSense", requestId, nodeId });
  });
  const unreadable = () => toast.info(say("ما قدرنا نقرا هالصورة|This picture couldn't be read|לא ניתן לקרוא את התמונה"), { description: say("جاية من مكان ما بيسمح نقرا ألوانها، أو لسا ما حمّلت.|It comes from a place that doesn't let its colours be read, or hasn't loaded yet.|היא ממקום שלא מאפשר לקרוא את צבעיה, או שעוד לא נטענה.") });
  /** A picture's focus point put on its subject, found from its pixels. */
  const findSubject = (node: PagesAPI.PageTreeNode) => void askPicture(node.id).then((r) => {
    if (!r) return void unreadable();
    if (!r.subject) return void toast.info(say("ما في موضوع واضح بهالصورة|No clear subject in this picture|אין נושא ברור בתמונה"), { description: say("خلّيناها متل ما هي: حدّد النقطة بإيدك.|It was left as it is: set the point by hand.|הושארה כמו שהיא: קבע את הנקודה ביד.") });
    void change(say("نقطة التركيز|Focus point|נקודת המיקוד"), [styleOp(node, screen, { focus: r.subject })]);
  });
  /** The part of the page (a section) an element is in. */
  const partOf = (sid: string) => {
    for (let up = index?.nodes.get(sid)?.parentId; up; up = index?.nodes.get(up)?.parentId) {
      const n = nodeOf(up);
      if (n?.type === "section") return n;
    }
    return undefined;
  };
  /** One of the selected element's tools (elementTools.ts): goes where it lives, or makes what it promises. */
  const runTool = (tool: ElementTool) => {
    if (!selFree || !index) return;
    const go = tool.go;
    if (go.kind === "focus") {
      if (openFocus(selFree.id)) showCard(go.card);
    } else if (go.kind === "videoEditor") {
      // The video editor takes the whole window: on a phone the sheet it was opened from gets out of its way.
      if (openFocus(selFree.id)) { setVideoEditor(true); if (phone) setSheet(false); }
    } else if (go.kind === "group") {
      goGroup(go.group, go.card);
    } else if (go.kind === "variables") {
      // On a phone the styles are a tab of the store's look sheet.
      if (phone) openSheet("look", "styles");
      else setLeftTab("styles");
      showCard("studio-variables");
    } else if (go.kind === "worldOn") {
      const host = nodeOf(go.hostId);
      if (host) void change(say("عالم فيزيائي|Physics world|עולם פיזיקלי"), worldOnOps(host)).then(() => goGroup("motion", go.card));
    } else if (go.kind === "aiWords") {
      setAiFor(selFree.id);
      showCard("studio-ai-words");
    } else if (go.kind === "pictureColours") {
      const nodeId = selFree.id;
      void askPicture(nodeId).then((r) => {
        if (!r || !r.colours.length) return void unreadable();
        setPictureLook({ nodeId, colours: r.colours, roles: r.roles });
        showCard("studio-picture-colours");
      });
    } else if (go.kind === "sceneFromVideo") {
      // After the part of the page that holds the video, across the whole width.
      let top = selFree.id;
      for (let up = index.nodes.get(top)?.parentId; up && up !== index.root; up = index.nodes.get(up)?.parentId) top = up;
      const at = (index.nodes.get(index.root)?.children ?? []).indexOf(top) + 1;
      const part = sceneFromVideo(shopLang, makeIds(), selFree);
      void change(say("مشهد تمرير من الفيديو|A scroll scene from the video|סצנת גלילה מהווידאו"), [{ op: "insert", parentId: index.root, index: at, node: part }], part.children![0].id).then(() => goGroup("content", "studio-scroll-scene"));
    }
  };
  const FOCUS_EMPTY: Record<string, string> = {
    image: "لسا ما في نجوم: دوّر على أماكنها بالصورة، أو شغّل القلم وكبّس عليها.|No stars yet: find their places in the picture, or turn the pen on and click it.|אין עדיין כוכבים: מצא מקומות או הפעל את העט ולחץ.",
    video: "الفيديو قطعة وحدة. للقص والترتيب والكلام والموسيقى: «افتح محرّر الفيديو» بإعداداته.|A video is one piece. To cut, order, add words and music: «Open the video editor» in its settings.|וידאו הוא חלק אחד. לחיתוך, סדר, מילים ומוזיקה: «פתח את עורך הווידאו» בהגדרות שלו.",
    model: "عم نقرا أجزاء المجسّم…|Reading the model's parts…|קוראים את חלקי המודל…",
    text: "النص قطعة وحدة: اكتب عليه بالصفحة.|Text is one piece: write on it in the page.|טקסט הוא חלק אחד: כותבים עליו בעמוד.",
    svg: "الرسمة ما فيها أشكال.|The drawing has no shapes.|אין צורות בציור.",
    container: "فاضية.|Empty.|ריק.",
    other: "ما إله أجزاء لحالها.|It has no parts of its own.|אין לו חלקים משלו.",
  };
  /** The opened element's parts, down the side (focus mode). */
  const focusSide = () => {
    const n = focus ? nodeOf(focus.id) : undefined;
    if (!focus || !n || !index) return null;
    const g = focusGroup(n);
    const parts = n.type === "model3d" ? (modelInfo?.nodeId === n.id ? modelInfo.parts.map((x) => ({ id: x.key, label: x.label || x.key, kind: "mesh", depth: 0 })) : []) : focusParts(n, index);
    return (
      <FocusParts
        title={`${focusTitle(g)} · ${say("أجزاؤها|Its parts|חלקיו")}`}
        parts={parts}
        chosen={focus.part?.id ?? (selected && selected !== focus.id ? selected : null)}
        onPick={(fp) => {
          if (fp.nodeId) {
            select(fp.nodeId);
            setFocus({ ...focus, part: null });
          } else {
            if (selected !== focus.id) select(focus.id);
            setFocus({ ...focus, part: fp });
            if (n.type === "slider" && /^slide-\d+$/.test(fp.id)) send({ type: "slideTo", nodeId: n.id, i: Number(fp.id.slice(6)) });
          }
        }}
        onOpen={(fp) => {
          if (fp.nodeId) openFocus(fp.nodeId);
        }}
        empty={say(FOCUS_EMPTY[g])}
      />
    );
  };
  /** The path along the top in focus mode: from the page to what's chosen inside the opened element. */
  const focusCrumbs = (): Crumb[] => {
    if (!focus || !index) return [];
    const ids = pathTo(index, selected && focusTrail(index, focus.id, selected) ? selected : focus.id, up).filter((x) => index.nodes.has(x));
    const at = ids.indexOf(focus.id);
    return ids.map((x, i) => ({ id: x, label: x === index.root ? say("الصفحة|Page|עמוד") : nodeOf(x)?.name || crumb(x), inside: i >= at }));
  };
  const themePanel = () => <ThemePanel themes={withOwnedTheme(themesQ.data?.themes ?? [], settings.data?.header)} failed={themesQ.isError} current={currentTheme} preview={themePreview} mode={themeMode} currentMode={savedTheme?.mode ?? null} original={ownsRose(settings.data?.header) && settings.data?.header?.storeDesign?.mode !== "cms"} onPreview={(t) => { if (busy) return; setThemePreview(t); setThemeMode(undefined); }} onMode={(mode) => { if (!busy) setThemeMode(mode); }} saving={themeSaving || busy} onSave={() => setAsking({ kind: "theme" })} />;
  const inspector = () => {
    if (!onePanel && leftTab === "styles" && siteOpen) return siteInspector();
    if (focus && !focusAll && index && nodeOf(focus.id)) return focusInspector();
    if (themeOpen && !onePanel) return themePanel();
    if (!selected || !index) {
      return (
        <>
          <p className="text-xs leading-6 text-white/45">
          {tr(
            "كبسة بتختار أعمق عنصر ظاهر. Alt مع الكبسة بتتنقل بين العناصر المتراكبة، و«شو في تحت الماوس» بعرضها بقائمة. كبستين على نص بتكتب مكانه. الأسهم بتنقل بين العناصر، وEsc للأب، وEnter لأول ابن أو لكتابة النص. Ctrl+Z للتراجع. Ctrl مع عجلة الماوس للتكبير، والمسطرة مع السحب للتحريك.",
            "Click to select the deepest visible object. Alt+click cycles overlapping objects; «What's under the mouse» lists them. Double-click text to write in place. Arrows move between elements, Esc goes to the parent, Enter to the first child or to write the text. Ctrl+Z undoes. Ctrl+wheel zooms, Space+drag moves the canvas.",
          )}
          </p>
          <ToolsGuide />
        </>
      );
    }
    if (multi) return <><MultiPanel names={chosen.map(label)} busy={busy} actions={multiActions} /><div className="mt-3 space-y-2 rounded-xl border border-white/10 p-3" data-testid="studio-fixed-spacing">
      <label className="block text-xs text-white/60">{tr("مسافة ثابتة (بكسل)","Fixed gap (px)")}<input type="number" min={0} max={2000} value={fixedGap} disabled={busy} onChange={e=>{const value=Number(e.target.value);if(Number.isFinite(value)&&value>=0&&value<=2000)setFixedGap(value);}} className="mt-1 w-full rounded-sm bg-surface-925 px-2 py-1" /></label>
      <div className="flex gap-2">{(["x","y"] as const).map(axis=><button type="button" key={axis} disabled={busy} onClick={()=>applyFixedGap(axis)} className="rounded-sm bg-white/6 px-2 py-1 text-xs" data-testid={`studio-spacing-${axis}`}>{axis==="x"?tr("أفقي","Horizontal"):tr("رأسي","Vertical")}</button>)}</div>
    </div></>;
    return (
      <div className="space-y-3" data-insp-list="">
        <nav className="flex flex-wrap items-center gap-1 text-[11px] text-white/50" aria-label={tr("المسار", "Path")} data-testid="studio-path">
          {selPath.map((pid, i) => (
            <span key={pid} className="flex items-center gap-1">
              {i ? <span className="inline-block ltr:-scale-x-100">‹</span> : null}
              <button type="button" onClick={() => select(pid, true)} className={`rounded-sm px-1 hover:bg-white/6 ${pid === selected ? "text-white" : ""}`}>
                {crumb(pid)}
              </button>
            </span>
          ))}
        </nav>
        <div className={foldOn ? "flex items-start gap-2" : undefined}>
          <div className="min-w-0 flex-1 text-base font-semibold">{label(selected)}</div>
          {foldOn ? (
            <details className="relative shrink-0 text-[11px] text-white/40" data-testid="studio-tech">
              <summary className="grid h-6 w-6 cursor-pointer select-none list-none place-items-center rounded-full hover:bg-white/6 hover:text-white/80 [&::-webkit-details-marker]:hidden" title={say("معلومات تقنية|Technical details|פרטים טכניים")} aria-label={say("معلومات تقنية|Technical details|פרטים טכניים")}>ⓘ</summary>
              <div className="absolute end-0 top-7 z-20 w-48 space-y-0.5 rounded-lg border border-white/10 bg-surface-950 p-2 shadow-xl" dir="ltr">
                <div className="font-mono" data-testid="studio-tech-id">{selExtra?.kind === "slot" ? selExtra.path : selected}</div>
                <div>{selShape ? `${Math.round(selShape.box.w / zoom)} × ${Math.round(selShape.box.h / zoom)}` : "—"}</div>
              </div>
            </details>
          ) : <div className="mt-0.5 font-mono text-[11px] text-white/35" dir="ltr">{selExtra?.kind === "slot" ? selExtra.path : selected}</div>}
        </div>
        {selFree && selFree.type !== "page" ? <div data-insp-as="behaviour" className="space-y-3"><SettingMarks key={`marks:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /><PerfPanel key={`perf:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /><WhenPanel key={`when:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /></div> : null}
        {/* One small row: the element opened on its own, then its tools by name (elementTools.ts). */}
        <ElementToolsCard
          compact={foldOn}
          // In the column with the basics, the element's own up / down / copy / delete end its tools' row.
          after={foldOn && selFree && selFree.type !== "page" ? (
            <NodeActions
              compact canUp={selPos > 0} canDown={selPos >= 0 && selPos < selSiblings.length - 1} busy={busy}
              onUp={() => nudge(selected, -1)} onDown={() => nudge(selected, 1)}
              onCopy={selFree.type === "cell" ? undefined : copySelected}
              onDelete={selFree.type === "cell" ? undefined : () => setAsking({ kind: "delete", nodeId: selected, name: label(selected), tree: true })}
            />
          ) : undefined}
          tools={selFree && selFree.type !== "page" && !focus ? elementTools(selFree, nodeOf(selNode?.parentId), selNode?.parentId && selNode.parentId !== index.root ? label(selNode.parentId) : "") : []} busy={busy} onGo={runTool}>
          {selected && selected !== index.root && shapeOf(selected) && focus?.id !== selected ? (
            <button type="button" onClick={() => openFocus(selected)} title={say("تركيز: العنصر لحاله مع أجزائه ومحرّره · F أو كبستين|Focus: the element on its own with its parts and its editor · F or double-click|מיקוד: הרכיב לבד עם חלקיו והעורך שלו · F או לחיצה כפולה")} className="rounded-full bg-accent-500/20 px-2 py-1 text-[11px] font-medium text-accent-100 hover:bg-accent-500/30" data-testid="studio-focus-enter">
              ✎ {foldOn ? say("لحاله|On its own|לבד") : say("افتحه لحاله · F|Open it on its own · F|פתיחה לבד · F")}
            </button>
          ) : null}
        </ElementToolsCard>
        {pictureLook && selFree && pictureLook.nodeId === selFree.id && !focus ? (() => {
          const fresh = coloursToAdd(dt.tokens, pictureLook.colours.map((c) => c.hex), (i) => ({ [adminLang()]: `${say("من الصورة|From the picture|מהתמונה")} ${i + 1}` }));
          const part = partOf(selFree.id);
          const backdrop = backdropOf(pictureLook.colours, pictureLook.roles);
          return (
            <PictureColoursCard
              look={pictureLook} busy={busy || dt.busy} room={fresh.length} partName={part ? label(part.id) : undefined}
              onAdd={() => {
                if (!fresh.length) return;
                // The variables are a draft until they are published (Styles → Variables): said, so they aren't left there.
                void dt.save(withGroup(dt.tokens, "colors", [...dt.tokens.colors, ...fresh])).then((ok) => {
                  if (ok) toast.success(say("انزادوا لألوان المتغيرات|Added to the colour variables|נוספו למשתני הצבע"), { description: say("هلأ بتختارهم بالإسم بأي عنصر. ليوصلوا للمتجر: الستايلات ← المتغيرات ← انشر.|Any element can take them by name now. To reach the shop: Styles → Variables → Publish.|כל רכיב יכול לקחת אותם בשם. כדי שיגיעו לחנות: סגנונות ← משתנים ← פרסם.") });
                });
              }}
              onDress={() => { if (part && pictureLook.roles) void change(say("ألوان القسم من الصورة|The part's colours from the picture|צבעי החלק מהתמונה"), [styleOp(part, "base", { bg: pictureLook.roles.ground, color: pictureLook.roles.ink })]); }}
              onBackdrop={backdrop && part ? () => void change(say("خلفية متحرّكة من الصورة|A moving backdrop from the picture|רקע נע מהתמונה"), [styleOp(part, "base", { bg: backdrop.bg, color: backdrop.ink, mesh: { colors: backdrop.mesh, soft: 65, move: true, speed: 0.8 } })]) : undefined}
              onClose={() => setPictureLook(null)}
            />
          );
        })() : null}
        {aiFor && selFree && aiFor === selFree.id && !focus ? (() => {
          const kind: AiWordsKind | null = selFree.type === "image" ? "picture" : selFree.type === "heading" || selFree.type === "text" || selFree.type === "button" ? selFree.type : null;
          if (!kind) return null;
          // Its words in the language being edited: a picture's description, a button's label, the text of the rest.
          const p = (selFree.props ?? {}) as Record<string, unknown>;
          const key = kind === "picture" ? "alt" : kind === "button" ? "label" : "text";
          const held = p[key];
          const words: Record<string, string> = held && typeof held === "object" ? (held as Record<string, string>) : typeof held === "string" && held ? { [shopLang]: held } : {};
          const src = typeof p.src === "string" ? p.src : "";
          return (
            <AiWordsCard
              key={`ai:${selFree.id}`}
              kind={kind} lang={shopLang} others={(langs.enabled as Lang[]).filter((l) => l !== shopLang)} text={words[shopLang] ?? ""}
              status={aiStatusQ.isSuccess ? (aiStatusQ.data.pageWriter ? "on" : "off") : aiStatusQ.isError ? "off" : "wait"}
              busy={busy}
              ask={async (action, more) => {
                try {
                  if (action === "describe") return [(await pictureAlt({ imageUrl: src.startsWith("/") && origin ? new URL(src, origin).toString() : src, lang: shopLang })).alt];
                  return (await pageWords({ action, kind: kind as "heading" | "text" | "button", lang: shopLang, to: more.to, about: more.about, text: plainWords(words[shopLang] ?? "") || undefined })).options;
                } catch (e) {
                  throw new Error(getApiErrorMessage(e));
                }
              }}
              onPick={(picked, to) => void change(kind === "picture" ? say("وصف الصورة|The picture's description|תיאור התמונה") : say("كلام بالذكاء|Words with AI|מילים עם AI"), [{ op: "setProps", nodeId: selFree.id, props: { ...p, [key]: { ...words, [to]: picked } } }])}
              onClose={() => setAiFor(null)}
            />
          );
        })() : null}
        {foldOn ? null : <dl className="grid grid-cols-2 gap-2 text-xs">
          <dt className="text-white/45">{tr("الحجم", "Size")}</dt>
          <dd dir="ltr" className="text-end">{selShape ? `${Math.round(selShape.box.w / zoom)} × ${Math.round(selShape.box.h / zoom)}` : "—"}</dd>
        </dl>}

        {selectedRegion ? <div className="space-y-3 rounded-xl border border-accent-400/30 p-3" data-testid="studio-region" data-region={selectedRegion}>
          <p className="text-xs text-white/70">{tr("الهيدر والفوتر مشتركان بين كل صفحات المتجر. التعديل يتم من محرر الجزء نفسه.", "Header and footer are shared across the store. Edit their own document to update every page.")}</p>
          <Link data-testid="studio-region-edit" className="block rounded-lg bg-accent-500 px-3 py-2 text-center text-xs text-white" to={ownedDesign?.mode === "cms" && ownedDesign[`${selectedRegion}Id`] ? `/studio/${encodeURIComponent(ownedDesign[`${selectedRegion}Id`]!)}?from=${encodeURIComponent(id)}` : "/admin/settings"}>{tr("تعديل", "Edit")} · {selectedRegion === "header" ? tr("الهيدر", "Header") : tr("الفوتر", "Footer")}</Link>
          <Link className="block text-xs text-accent-200" to="/admin/nav">{tr("قائمة روابط", "Menu of links")}</Link>
        </div> : null}

        {lookTarget && (selExtra?.kind === "detail" || selExtra?.kind === "auto" || selExtra?.kind === "part" || selExtra?.kind === "slot") && !selectedRegion ? (() => {
          const ownerId = selPath.filter(pid => index!.nodes.has(pid)).at(-1);
          const ownerType = selExtra.kind === "detail" ? nodeOf(selExtra.owner.slice(2))?.type : undefined;
          return <PartKindCard
            kind={lookTarget.kind}
            preview={partContent?.binding.value ?? (selExtra.kind === "detail" ? selExtra.text ?? selExtra.label : undefined)}
            owner={ownerId && ownerId !== selected ? crumb(ownerId) : undefined}
            live={selExtra.kind === "detail" && !partContent && lookTarget.kind === "text" && (ownerType === "countdown" || ownerType === "clock")}
            count={selExtra.kind === "detail" || selExtra.kind === "part" ? selExtra.count : 1}
            onOwner={selExtra.kind === "detail" || selExtra.kind === "auto" ? () => select(ownerId ?? index!.root, true) : undefined}
            drawing={selExtra.kind === "detail" && ownerType === "lib" ? selExtra.tag : undefined}
          />;
        })() : null}
        {/* A click inside a theme library piece picks a part of it: the piece's own words, sizes and colours stay at hand. */}
        {selExtra?.kind === "detail" && !selectedRegion && nodeOf(selExtra.owner.slice(2))?.type === "lib" ? (
          <LibraryPartPanel key={`lib:${selExtra.owner}`} node={nodeOf(selExtra.owner.slice(2))!} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} part={{ words: selExtra.words ?? [], drawing: selExtra.tag, path: selExtra.key, kind: selExtra.lookKind, inside: selExtra.lookKind === "box" ? libCardParts(layout?.items, selExtra.owner, selExtra.target) : undefined }} shopOrigin={origin || undefined} />
        ) : null}

        {partContent ? <fieldset disabled={busy} className="space-y-2 rounded-xl border border-white/10 p-3" data-testid="studio-part-content">
          <Field label={tr("النص", "Text")} value={partContent.binding.value} multiline={partContent.binding.line === undefined && partContent.part.lookKind === "text"} testId="studio-part-words" onSave={value => savePartContent(selected, value)} />
          <button type="button" disabled={Boolean(editing)} className="w-full rounded-lg bg-accent-500 px-3 py-2 text-xs text-white" data-testid="studio-part-edit-text" onClick={() => startText(selected)}>{tr("كتابة النص مكانه", "Write the text in place")}</button>
          {partHref ? <Field label={tr("الرابط", "Link")} value={partHref.value} testId="studio-part-href" onSave={value => {
            const href = value.trim();
            if (!/^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)[^\s<>"'`\\]*$/i.test(href)) return;
            const props = structuredClone(partContent.owner.props);
            const parent = getPath(props, partHref.path.slice(0, -1));
            if (parent && typeof parent === "object") {
              (parent as Record<string, unknown>).href = href;
              void change(tr("تعديل", "Edit"), [{ op: "setProps", nodeId: partContent.owner.id, props }]);
            }
          }} /> : null}
        </fieldset> : null}
        {selExtra?.kind === "detail" && !selectedRegion && !partContent && selExtra.lookKind === "text" && nodeOf(selExtra.owner.slice(2))?.type !== "lib" ? <p className="text-xs leading-5 text-white/60" data-testid="studio-part-source">{nodeOf(selExtra.owner.slice(2))?.type === "countdown" ? tr("هذا رقم حي يحسبه العدّاد. لتغيير قيمته، افتح إعدادات العنصر الأصلي وعدّل موعد العدّ. يمكنك تغيير خطه وشكله هنا.", "This is a live countdown value. Open Owner settings to change the end time. Its type and appearance can be changed here.") : tr("محتوى هذا الجزء مرتبط ببيانات العنصر. افتح إعدادات العنصر الأصلي لتعديله؛ الشكل والخط قابلان للتعديل هنا.", "This content comes from the object's data. Open Owner settings to edit its source; its appearance and typography can be edited here.")}</p> : null}


        {selExtra?.kind === "slot" && selExtra.edit === "list" ? (
          <Field
            label={`${tr("سطر لكل لفّة، بلغة الصفحة المعروضة", "One line per turn, in the shown page language")}: ${LANG_NAME[shopLang]}`}
            multiline
            value={(() => {
              const v = fieldValue(sectionOf(selExtra.sectionId), shopLang, main, parsePath(selExtra.path));
              return Array.isArray(v) ? v.join("\n") : "";
            })()}
            onSave={(v) => void setField(selExtra.sectionId, parsePath(selExtra.path), v.split("\n").map((x) => x.trim()).filter(Boolean), shopLang)}
            testId="studio-slot-list"
          />
        ) : null}
        {selExtra?.kind === "slot" && selExtra.link ? (
          <Field
            label={tr("رابط الزر (صفحة بالمتجر متل /shop، أو https://…)", "The button's link (a store page like /shop, or https://…)")}
            value={String(fieldValue(sectionOf(selExtra.sectionId), main, main, parsePath(selExtra.link)) ?? "")}
            onSave={(v) => {
              const t = v.trim();
              if (!t) void setField(selExtra.sectionId, parsePath(selExtra.link!), null, main);
              else if (/^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)[^\s<>"'`\\]*$/i.test(t)) void setField(selExtra.sectionId, parsePath(selExtra.link!), t, main);
              else toast.error(tr("الرابط لازم يبلّش بـ / أو https://", "A link starts with / or https://"));
            }}
            testId="studio-slot-link"
          />
        ) : null}
        {selExtra?.kind === "part" || selExtra?.kind === "auto" ? <PartInfo extra={selExtra} /> : null}
        {selExtra?.kind === "slot" && selExtra.edit !== "media" && selExtra.edit !== "list" ? (
          <div className="space-y-2">
            <button type="button" className="w-full rounded-lg bg-accent-500 px-3 py-2 text-xs font-medium text-white disabled:opacity-40" disabled={Boolean(editing)} onClick={() => startText(selected)} data-testid="studio-edit-text">
              {editing ? tr("عم تكتب بالصفحة… (Enter للحفظ، Esc للإلغاء)", "Writing in the page… (Enter saves, Esc cancels)") : tr("كتابة النص مكانه", "Write the text in place")}
            </button>
            <p className="text-[11px] leading-5 text-white/40">
              {selExtra.edit === "lines" ? tr("نص بأكتر من سطر: Enter لسطر جديد، Ctrl+Enter للحفظ.", "Several lines: Enter for a new line, Ctrl+Enter saves.") : null}{" "}
              {tr("بينحفظ بلغة الصفحة المعروضة", "Saved in the shown page language")}: {LANG_NAME[shopLang]}
            </p>
          </div>
        ) : null}
        {selExtra?.kind === "slot" && (selExtra.edit === "text" || selExtra.edit === "lines") ? (
          <WordsPanel
            langs={langs.enabled}
            main={main}
            names={LANG_NAME}
            multiline={selExtra.edit === "lines"}
            busy={busy}
            valueOf={(l) => wordOf(selExtra, l)}
            onSave={(l, v) => saveWord(selExtra, l, v)}
          />
        ) : null}
        {selExtra?.kind === "slot" && selExtra.edit === "media" ? (
          <MediaSlot
            kind={selExtra.media === "video" ? "video" : "image"}
            value={String(fieldValue(sectionOf(selExtra.sectionId), main, main, parsePath(selExtra.path)) ?? "")}
            busy={busy}
            onSet={(url) => void setField(selExtra.sectionId, parsePath(selExtra.path), url, main)}
          />
        ) : null}

        {/* A part of an old section or scene: its look and motion (all of its kind, for a marked piece). */}
        {lookSel && lookTarget ? (
          <div className="space-y-3" data-testid="studio-look-target" data-target={lookTarget.target}>
            {selExtra?.kind === "detail" && layout?.items.some(item => item.kind === "detail" && item.owner === selExtra.owner && item.key === selExtra.key && item.geometry?.partMoveSafe === false) ? <p role="status" className="text-xs text-white/60">{tr("هذا التحويل غير قابل للتحرير المباشر حاليًا. استخدم إعدادات المكان والحجم من اللوحة.", "This transform currently needs the layout controls for position and size.")}</p> : null}
            {selExtra?.kind === "part" && selExtra.count > 1 ? <p className="text-[11px] leading-5 text-accent-200/80">{tr(`الشكل والحركة بيتغيّروا للـ ${selExtra.count} كلهم.`, "The look and motion change for all {0} of them.", [selExtra.count])}</p> : null}
            {lookTarget.kind !== "box" ? <StatesBar node={lookSel} state={styleState} onState={setStyleState} /> : null}
            {styleState !== "normal" && lookTarget.kind !== "box" ? (
              stateLooks(lookSel, styleState, lookChange, lookTarget.kind === "text" || lookTarget.kind === "button")
            ) : (
              <>
                {/* The object's own controls first (words for a text, the button for a button, the picture for a picture)… */}
                {lookTarget.kind === "text" ? <TextStylePanel node={lookSel} screen={screen} busy={busy} onOps={lookChange} /> : null}
                {lookTarget.kind === "text" ? <TypeMorePanel node={lookSel} screen={screen} busy={busy} onOps={lookChange} /> : null}
                {lookTarget.kind === "button" ? (
                  <>
                    <ButtonStylePanel node={lookSel} screen={screen} busy={busy} onOps={lookChange} />
                    <TextStylePanel node={lookSel} screen={screen} busy={busy} onOps={lookChange} only={["font", "size", "weight", "color"]} />
                  </>
                ) : null}
                {lookTarget.kind === "image" || lookTarget.kind === "video" ? <MediaStylePanel node={lookSel} screen={screen} busy={busy} onOps={lookChange} /> : null}
                {lookTarget.kind === "image" || lookTarget.kind === "video" ? <FiltersPanel node={lookSel} screen={screen} busy={busy} onOps={lookChange} /> : null}
                {/* …then its place, size, box and spacing, the same for every kind. */}
                {selExtra?.kind === "detail" || selExtra?.kind === "auto" ? <>
                  <PartSizeFields node={lookSel} screen={screen} busy={busy} onOps={lookChange} />
                  <BoxPanel node={lookSel} screen={screen} busy={busy} onOps={lookChange} />
                  <PadPanel node={lookSel} screen={screen} busy={busy} onOps={lookChange} />
                </> : null}
                <ShowOnPanel node={lookSel} busy={busy} onOps={lookChange} />
                {lookTarget.kind !== "box" || selExtra?.kind === "detail" ? <LookPanel node={lookSel} screen={screen} busy={busy} limited onOps={lookChange} onPreview={(vars) => send({ type: "previewLook", target: lookTarget.target, vars })} /> : null}
              </>
            )}
            {!lookTarget.target.startsWith("b:") || lookTarget.target.includes("/") ? (
              <MotionPanel
                node={lookSel}
                busy={busy}
                onOps={(l, ops) => {
                  playNext.current = lookTarget.target;
                  lookChange(l, ops);
                }}
                onPlay={() => send({ type: "motionPlay", nodeId: lookTarget.target })}
              />
            ) : null}
          </div>
        ) : null}

        {selSection && topAt >= 0 ? (
          <>
            <SectionActions
              canUp={topAt > 0}
              canDown={topAt < pageKids.length - 1}
              hidden={!selSection.isVisible}
              busy={busy}
              onUp={() => void moveItem(selected, -1)}
              onDown={() => void moveItem(selected, 1)}
              onToggle={() => void run(selSection.isVisible ? tr("إخفاء", "Hide") : tr("إظهار", "Show"), [{ op: "setVisible", sectionId: selSection.id, visible: !selSection.isVisible }])}
              onDelete={() => setAsking({ kind: "delete", nodeId: selected, name: label(selected) })}
            />
            {!selSection.isVisible ? <p className="text-[11px] text-amber-200/80">{tr("مخفي عن الزبون. لسا موجود هون وبالطبقات.", "Hidden from customers. Still here and in the layers.")}</p> : null}
            <SectionSettings
              type={selSection.type}
              data={selSection.data as Record<string, unknown>}
              words={(fieldValue(selSection, shopLang, main, []) ?? {}) as Record<string, unknown>}
              busy={busy}
              onSet={(path, value, inLanguage) => void setField(selSection.id, path, value, inLanguage ? shopLang : main)}
              rose={wearsRose(settings.data?.header)}
            />
            <ConvertPanel section={selSection as OldSection} main={main} rose={roseOf(selSection as OldSection)} busy={busy} onConvert={() => convertOld([selected!])} />
          </>
        ) : null}

        {selBlock ? (
          <div className="space-y-2">
            <SectionActions
              canUp={!FIXED_BLOCKS.has(selBlock) && (topAt >= 0 ? topAt : indexAt(selected)) > 0}
              canDown={!FIXED_BLOCKS.has(selBlock) && (topAt >= 0 ? topAt < pageKids.length - 1 : indexAt(selected) < pageKids.length)}
              hidden={false}
              busy={busy}
              onUp={() => void moveItem(selected, -1)}
              onDown={() => void moveItem(selected, 1)}
              onToggle={() => {
                const flag = BLOCK_FLAG[selBlock];
                if (flag && heroSection) void run(tr("إخفاء", "Hide"), [{ op: "setField", sectionId: heroSection.id, lang: main, path: [flag], value: false }]);
              }}
            />
            {heroSection ? (
              <SceneSettings
                block={selBlock}
                scene={(((heroSection.data as Record<string, unknown>)?.roseScenes ?? {}) as Record<string, Record<string, unknown> | undefined>)[selBlock]}
                shown={blockShown(heroSection.data as Record<string, unknown> | undefined, selBlock)}
                busy={busy}
                onShown={(on) => void run(on ? tr("إظهار", "Show") : tr("إخفاء", "Hide"), [{ op: "setField", sectionId: heroSection.id, lang: main, path: [BLOCK_FLAG[selBlock]], value: on }])}
                onSeed={(part, hex) => void setField(heroSection.id, ["roseScenes", selBlock, part, "seed"], hex, main)}
              />
            ) : null}
            {topAt >= 0 ? (
              <button type="button" className="rounded-lg bg-white/6 px-2 py-1 text-xs hover:bg-white/10" disabled={busy} onClick={() => void run(tr("مكان تلقائي", "Automatic place"), [{ op: "placeBlock", block: selBlock as "seasons", index: null }])}>
                {tr("رجوع لمكانه التلقائي", "Back to its automatic place")}
              </button>
            ) : null}
            <p className="text-[11px] leading-5 text-white/40">
              {tr("الإخفاء بيصير من إعدادات الافتتاح، ومن هناك بيرجع.", "Hiding goes through the opening's settings, and it comes back from there.")}{" "}
              {selBlock === "instagram"
                ? tr("بيطلع لما يكون للمتجر رابط إنستغرام (الإعدادات ← أسفل الصفحة) وما في آراء زبائن بالصفحة.", "It shows when the store has an Instagram link (Settings → footer) and the page has no customer reviews.")
                : selBlock === "fabric"
                  ? tr("مكانه ثابت: بعد أول قسم منتجات.", "Its place is fixed: after the first products section.")
                  : null}
            </p>
          </div>
        ) : null}

        {selNode?.node.type === "block" ? (
          <div className="space-y-3">
            <NodeActions
              canUp={selPos > 0}
              canDown={selPos >= 0 && selPos < selSiblings.length - 1}
              busy={busy}
              onUp={() => nudge(selected, -1)}
              onDown={() => nudge(selected, 1)}
              onDelete={() => setAsking({ kind: "delete", nodeId: selected, name: label(selected), tree: true })}
            />
            <BlockLinkPanel node={selNode.node} busy={busy} onEdit={(blockId) => window.location.assign(`/studio/${encodeURIComponent(blockId)}?from=${encodeURIComponent(id)}`)} onUnlink={() => void unlinkBlock(selNode.node)} />
          </div>
        ) : null}

        {pageQ.data?.kind === "component" && index ? <ComponentDocPanel variants={(index.nodes.get(index.root)?.children ?? []).map((x) => index.nodes.get(x)?.node).find((n) => n?.type === "section")?.children ?? []} busy={busy} onAddVariant={addVariant} /> : null}
        {selFree ? (
          <div className="space-y-3" data-insp-list="">
            {foldOn && !focus ? (
              <BasicsCard
                key={`basics:${selFree.id}`} node={selFree} screen={screen} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} ids={makeIds}
                onEditPicture={selFree.type === "image" ? () => { const t = elementTools(selFree, nodeOf(selNode?.parentId), "").find((x) => x.id === "image-edit"); if (t) runTool(t); } : undefined}
              />
            ) : null}
            {foldOn && selFree.type !== "page" ? null : <NodeActions
              canUp={selPos > 0}
              canDown={selPos >= 0 && selPos < selSiblings.length - 1}
              busy={busy}
              onUp={() => nudge(selected, -1)}
              onDown={() => nudge(selected, 1)}
              onCopy={selFree.type === "cell" ? undefined : copySelected}
              onDelete={selFree.type === "cell" ? undefined : () => setAsking({ kind: "delete", nodeId: selected, name: label(selected), tree: true })}
            />}
            <InspectorGroup id="content" />
            {WRITABLE.has(selFree.type) ? (
              <button type="button" className="w-full rounded-lg bg-accent-500 px-3 py-2 text-xs font-medium text-white disabled:opacity-40" disabled={Boolean(editing) || busy} onClick={() => startText(selected)} data-testid="studio-edit-node">
                {editing ? tr("عم تكتب بالصفحة… (Enter للحفظ، Esc للإلغاء)", "Writing in the page… (Enter saves, Esc cancels)") : tr("اكتب بالصفحة مع تنسيق (أو كبستين عليه)", "Write on the page with formatting (or double-click it)")}
              </button>
            ) : null}
            {EDITABLE.has(selFree.type) ? <ContentPanel node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} skip={foldSkip} /> : null}
            {COMMERCE_TYPES.has(selFree.type) ? <CommercePanel node={selFree} busy={busy} lang={shopLang} onOps={(label, ops) => void change(label, ops)} /> : null}
            {selFree.type === "columns" ? <ColumnsPanel node={selFree} screen={screen} busy={busy} ids={makeIds} onOps={(l, ops) => void change(l, ops)} skip={foldSkip} /> : null}
            {selFree.type === "cell" ? (
              <CellPanel node={selFree} cols={nodeOf(selNode?.parentId) ?? null} busy={busy} onOps={(l, ops) => void change(l, ops, ops.some((o) => o.op === "remove" && o.nodeId === selected) ? selNode?.parentId ?? null : undefined)} />
            ) : null}
            {selFree.type === "section" ? <SectionPanel node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} skip={foldSkip} /> : null}
            {selFree.type === "deck" ? <DeckPanel node={selFree} lang={shopLang} busy={busy} ids={makeIds()} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "scrollScene" ? <ScrollScenePanel key={`scene:${selFree.id}`} node={selFree} lang={shopLang} busy={busy} ids={makeIds()} onOps={(l, ops) => void change(l, ops)} onSeek={(at) => send({ type: "motionSceneSeek", nodeId: selFree.id, at })} onSelect={(sid) => select(sid, true)} /> : null}
            {nodeOf(selNode?.parentId)?.type === "scrollScene" ? <CuePanel key={`cue:${selFree.id}`} node={selFree} scene={nodeOf(selNode?.parentId)!} busy={busy} onOps={(l, ops) => void change(l, ops)} onSeek={(at) => send({ type: "motionSceneSeek", nodeId: selNode!.parentId!, at })} /> : null}
            {selFree.type === "collectionList" ? <CollectionListPanel node={selFree} collections={collectionsQ.data} lang={shopLang} busy={busy} onProps={(props) => void change(say("قائمة المجموعة|Collection list|רשימת אוסף"), [{ op: "setProps", nodeId: selFree.id, props }])} /> : null}
            {(() => { const c = index ? bindContext(index, selFree.id, { id, kind: pageQ.data?.kind }, collectionsQ.data) : null; return c ? <BindPanel key={`bind:${selFree.id}`} node={selFree} collection={c} lang={shopLang} busy={busy} live={!!index && inLiveList(index, selFree.id)} onProps={(props) => void change(say("ربط بحقل|Connect to a field|חיבור לשדה"), [{ op: "setProps", nodeId: selFree.id, props }])} /> : null; })()}
            {selFree.type === "component" ? <ComponentInstancePanel node={selFree} components={componentsQ.data} lang={shopLang} busy={busy} onProps={(props) => void change(say("نسخة المكوّن|Component instance|מופע רכיב"), [{ op: "setProps", nodeId: selFree.id, props }])} onEdit={(cid) => window.location.assign(`/studio/${encodeURIComponent(cid)}?from=${encodeURIComponent(id)}`)} onDetach={(variant) => detachInstance(selFree, variant)} /> : null}
            {selFree.type === "svg" ? <SvgPanel key={selFree.id} node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "popup" ? <PopupPanel node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "lib" ? <LibraryPiecePanel key={`lib:${selFree.id}`} node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {(BLOCK_KINDS as readonly string[]).includes(selFree.type) ? <ContentBlocksPanel node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "instrument" ? <InstrumentPanel node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "chart" ? <ChartPanel node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "clock" ? <ClockPanel node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "model3d" ? <Model3dPanel key={selFree.id} node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "game" ? <GameStagePanel key={`game:${selFree.id}`} node={selFree} lang={shopLang} busy={busy} colours={templateColours} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "glScene" ? <GlScenePanel key={`gl:${selFree.id}`} node={selFree} mode="element" lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "product360" ? <Product360Panel node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "video" ? <div data-insp-as="look"><VideoOverlayPanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} onPreview={(vars) => send({ type: "previewLook", nodeId: selected, vars })} /></div> : null}
            <InspectorGroup id="look" />
            <StylePickPanel node={selFree} ss={ss} busy={busy} onOps={(l, ops) => void change(l, ops)} onEdit={(sid) => { setLeftTab("styles"); setSiteSel(sid); }} />
            <StatesBar node={selFree} state={styleState} onState={setStyleState} />
            {styleState !== "normal" ? (
              stateLooks(selFree, styleState, (l, ops) => void change(l, ops), WORDY_TYPES.has(selFree.type))
            ) : (
              <>
                {WRITABLE.has(selFree.type) && ink?.nodeId === selFree.id ? <ContrastNote ink={ink.ink} busy={busy} onFix={WORDY_TYPES.has(selFree.type) ? (hex) => void change(say("لون الكلام|Text colour|צבע הטקסט"), [styleOp(selFree, screen, { color: hex })]) : undefined} /> : null}
                {selFree.type === "heading" || selFree.type === "text" ? <TextStylePanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} skip={foldSkip} /> : null}
                {selFree.type === "heading" || selFree.type === "text" ? <TypeMorePanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
                {selFree.type === "icon" ? <TextStylePanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} only={["iconSize", "size", "color", "align"]} skip={foldSkip} /> : null}
                {selFree.type === "button" ? (
                  <>
                    <ButtonStylePanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} skip={foldSkip} />
                    <TextStylePanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} only={["font", "size", "weight"]} />
                  </>
                ) : null}
                {selFree.type === "image" || selFree.type === "video" || selFree.type === "slider" ? <MediaStylePanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} skip={foldSkip} onFindSubject={selFree.type === "image" ? () => findSubject(selFree) : undefined} /> : null}
                {selFree.type !== "spacer" ? <BoxPanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} skip={[...(boxSkip(selFree.type) ?? []), ...(foldSkip?.has("boxBg") ? ["bg" as const] : []), ...(foldSkip?.has("boxRadius") ? ["radiusRange" as const] : []), ...(foldSkip?.has("shadow") ? ["shadow" as const] : [])]} /> : null}
                <StickyPanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} />
                <OverflowPanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} />
                {PATTERNED.has(selFree.type) ? <PatternPanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
                <FiltersPanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} />
                <FormPanel key={`form:${selFree.id}:${screen}`} node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} />
                <CodePanel key={`code:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} />
                <LookPanel node={selFree} screen={screen} busy={busy} onOps={(l, ops) => void change(l, ops)} onPreview={(vars) => send({ type: "previewLook", nodeId: selected, vars })} />
              </>
            )}
            <InspectorGroup id="motion" />
            <MotionPanel
              node={selFree}
              busy={busy}
              onOps={(l, ops) => {
                playNext.current = selected;
                void change(l, ops);
              }}
              onPlay={() => send({ type: "motionPlay", nodeId: selected })}
            />
            <KeyframesPanel
              key={`keys:${selFree.id}`}
              node={selFree}
              busy={busy}
              onOps={(l, ops) => {
                playNext.current = selected;
                void change(l, ops);
              }}
              onPlay={() => send({ type: "motionPlay", nodeId: selected })}
            />
            {selFree.type === "image" ? <Photo3dPanel key={`p3d:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "image" ? <PopOutPanel key={`pop:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "image" || selFree.type === "slider" || selFree.type === "video" ? <PictureFxPanel key={`glfx:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} onTry={() => send({ type: "motionGlfx", nodeId: selFree.id })} /> : null}
            {selFree.type !== "page" ? <ScrollEffectsPanel key={`scroll:${selFree.id}`} node={selFree} sections={pageKids.filter((n) => n.type === "section")} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {WORLD_HOSTS.has(selFree.type) ? (
              <WorldPanel
                key={`world:${selFree.id}`} node={selFree} busy={busy}
                onOps={(l, ops) => void change(l, ops)}
                onPlay={() => send({ type: "physicsPlay", nodeId: selFree.id })}
                onStop={() => send({ type: "physicsStop" })}
                onBake={(seconds) => new Promise<BakedKeys | null>((resolve) => {
                  const requestId = `bake${++artSeq.current}`;
                  const timer = window.setTimeout(() => { if (bakeWait.current?.requestId === requestId) bakeWait.current = null; resolve(null); }, 15000);
                  bakeWait.current = { requestId, done: (k) => { window.clearTimeout(timer); resolve(k); } };
                  send({ type: "physicsBake", requestId, nodeId: selFree.id, seconds });
                })}
              />
            ) : null}
            {worldOfNode(index.nodes.get(index.nodes.get(selFree.id)?.parentId ?? "")?.node) ? <BodyPanel key={`body:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)}
              others={(index.nodes.get(index.nodes.get(selFree.id)?.parentId ?? "")?.children ?? []).filter((c) => c !== selFree.id && !((index.nodes.get(c)?.node.props as { body?: { out?: boolean } } | undefined)?.body?.out)).map((c) => ({ id: c, name: label(c) }))} /> : null}
            <InspectorGroup id="decor" />
            {canCover(selFree) && pageKids.some((n) => n.id === selFree.id) ? <CoverPanel node={selFree} isLast={pageKids[pageKids.length - 1]?.id === selFree.id} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {canCover(selFree) && pageKids.some((n) => n.id === selFree.id) ? <PaintPanel node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            <EdgesPanel key={`edges:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} />
            {selFree.type === "section" ? <ParticlesPanel node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "section" ? <ScenePanel node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "section" ? <GlScenePanel key={`glbg:${selFree.id}`} node={selFree} mode="bg" lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "section" ? <ShaderPanel key={`shader:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "section" ? <TrailPanel node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type === "stack" || selFree.type === "grid" || selFree.type === "cell" ? <SpacePanel key={`space:${selFree.id}`} node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            <InspectorGroup id="behaviour" />
            <TriggersPanel key={`triggers:${selFree.id}`} node={selFree} lang={shopLang} targets={[...index.nodes.values()].filter(x => x.node.type !== "page").map(x => ({ id: x.node.id, label: x.node.name || typeLabel(x.node.type), type: x.node.type }))} busy={busy} onOps={(label, ops) => void change(label, ops)} onTest={(i, fail) => send({ type: "motionTriggerTest", nodeId: selFree.id, index: i, ...(fail ? { fail: true } : {}) })} />
            <VisualControlsPanel key={`visual:${selFree.id}`} node={selFree} targets={[...index.nodes.values()].filter(x => x.node.type !== "page").map(x => ({ id: x.node.id, label: x.node.name || x.node.type }))} busy={busy} onOps={(label, ops) => void change(label, ops)} onTest={event => send({ type: "testInteraction", nodeId: selFree.id, event })} />
            {selFree.type !== "page" ? <CursorTextPanel key={`cursor:${selFree.id}`} node={selFree} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {selFree.type !== "page" && index.nodes.get(index.root) ? <ElementLooksPanel key={`looks:${selFree.id}`} node={selFree} root={index.nodes.get(index.root)!.node} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} onPreview={(i) => send({ type: "pt-studio-look", index: i })} /> : null}
            {selFree.type !== "cell" ? <ShowOnPanel node={selFree} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
            {!["section", "cell", "columns", "page", "component", "popup"].includes(selFree.type) && pageQ.data?.kind !== "component" ? <MakeComponentPanel key={`make:${selFree.id}`} node={selFree} busy={busy} onMake={(name) => makeComponent(selFree, name)} /> : null}
            {selFree.type === "section" && selNode?.parentId === index.root && pageQ.data?.kind !== "block" ? <SaveBlockPanel node={selFree} busy={busy} onSave={(name, link) => saveBlock(selFree, name, link)} /> : null}
            <AddMenu
              kinds={ADDABLE.filter((k) => canAdd(k, "inside") || canAdd(k, "after"))}
              busy={busy}
              title={index && canHold(index, selected, probe("text")) ? tr("إضافة لجوّا", "Add inside") : tr("إضافة بعده", "Add after it")}
              onAdd={(k, src) => addKind(k, src, canAdd(k, "inside") ? "inside" : "after")}
              onDragKind={(k) => (adding.current = k)}
            />
          </div>
        ) : null}
        {selFree && selFree.type !== "page" ? <InspectorGroup id="layout" /> : null}
        {selNode && pageItemNode && ["section", "legacy", "roseBlock"].includes(pageItemNode.type) ? <SectionObjectsPanel
          node={pageItemNode} selected={selected} busy={busy}
          canAdd={kind => { const c = insertCtx((x) => `__${x}`); return Boolean(c && insertOps(c, pageItemNode.id, probe(kind), "inside")); }}
          onAdd={kind => addKind(kind, undefined, "inside", pageItemNode.id)}
          onSelect={nodeId => select(nodeId, true)}
        /> : null}

        {selFree&&!['page','section','cell','columns'].includes(selFree.type)?<>
          <div className="space-y-2 rounded-xl border border-white/10 p-3" data-testid="studio-movement">
            <div className="text-xs text-white/70">{tr("اتجاه التحريك داخل الحاوية","Movement within the container")}</div>
            <div className="grid grid-cols-2 gap-1">{([['vertical',tr("رأسي فقط","Vertical only")],['horizontal',tr("أفقي فقط","Horizontal only")],['both',tr("المحوران داخل الحاوية","Both axes inside")],['free',tr("حر","Free")]] as const).map(([mode,label])=><button type="button" key={mode} disabled={busy} aria-pressed={movementOf(selFree,screen)===mode} className={`rounded-sm px-2 py-1.5 text-xs ${movementOf(selFree,screen)===mode?'bg-accent-500/30':'bg-white/6'}`} data-testid={`studio-movement-${mode}`} onClick={()=>{setCanvasMode("free");saveCanvasMode("free");void change(tr("اتجاه التحريك","Movement direction"),[styleOp(selFree,screen,{movement:mode})]);}}>{label}</button>)}</div>
            {screen!=="base"?<button type="button" disabled={busy} className="text-[10px] text-white/50" data-testid="studio-movement-inherit" onClick={()=>void change(tr("اتجاه التحريك","Movement direction"),[styleOp(selFree,screen,{movement:null})])}>{tr("اتبع الشاشة الأكبر","Follow the larger screen")}</button>:null}
          </div>
          <LayoutConstraintsPanel key={`${selFree.id}:${screen}`} value={((selFree.style as Record<string,{constraints?:SizeConstraints}>|undefined)?.[screen]?.constraints)??{}} busy={busy} onChange={value=>setSizeConstraints(selFree,value)} />
        </>:null}

        {selFree?.children?.length && !["page", "section", "cell", "columns"].includes(selFree.type) ? <label className="flex items-start gap-2 rounded-lg border border-white/10 p-2 text-xs">
          <input type="checkbox" checked={scaleContents} disabled={busy} data-testid="studio-scale-contents" onChange={event => { const on = event.target.checked; setScaleContents(on); saveScaleContents(on); }} />
          <span>{tr("تحجيم المحتوى مع الحاوية", "Scale contents with the container")}<span className="mt-1 block text-[11px] text-white/45">{tr("كل العناصر والنصوص بداخلها تكبر وتصغر بنفس النسبة. أطفئه لتغيير حدود الحاوية وحدها.", "All nested objects and text grow and shrink in proportion. Turn off to resize only the container frame.")}</span></span>
        </label> : null}

        {selected === index.root || pageItemOf({ index, up, extras, pageIndex: indexAt, ids: makeIds() }, selected) ? (
          <div className="space-y-2 rounded-xl border border-white/8 p-3" data-testid="studio-add-section">
            <div className="text-xs font-medium text-white/70">
              {selected === index.root ? tr("قسم جديد بأعمدة، آخر الصفحة", "A new section with columns, at the end of the page") : tr("قسم جديد بأعمدة، بعد هاد", "A new section with columns, after this one")}
            </div>
            <SplitPicker busy={busy} onPick={(w) => addSection(w)} testId="studio-new-section" />
            <button type="button" className="w-full rounded-lg bg-accent-500/20 px-2 py-1.5 text-xs text-accent-100 hover:bg-accent-500/30" onClick={() => setLeftTab("add")} data-testid="studio-open-add">
              + {tr("إضافة أي إشي هون (لوحة الإضافة)", "Add anything here (the Add panel)")}
            </button>
          </div>
        ) : null}

        {selected === index.root ? <div className="space-y-3 rounded-xl border border-white/8 p-3" data-testid="studio-page-motion">
          <div className="text-xs font-medium text-white/70">{tr("حركة عناصر الصفحة", "Page element motion")}</div>
          <p className="text-[11px] leading-5 text-white/45">{tr("بتتطبق على عناصر هالصفحة وبتقدر تتراجع عنها. تشغيل الفيديو وحركة الموديل ثلاثي الأبعاد إلهم إعداداتهم الخاصة.", "Applies to this page's elements and can be undone. Video playback and 3D model movement have their own settings.")}</p>
          <MotionProfileFields value={pageMotion} onChange={setPageMotion} busy={busy} />
          <button type="button" className="w-full rounded-lg bg-accent-500/20 px-2 py-2 text-xs text-accent-100 disabled:opacity-40" disabled={busy || (!pageMotion.engine && (!pageMotion.preset || pageMotion.preset === "original"))} onClick={() => {
            const root = latest.current?.tree.root;
            if (root) void change(tr("حركة عناصر الصفحة", "Page element motion"), pageMotionOps(root, pageMotion));
          }} data-testid="studio-page-motion-apply">{tr("تطبيق على الصفحة", "Apply to page")}</button>
        </div> : null}
        {selected === index.root && rumAlerts.data && pageQ.data ? (
          <SlowdownAlert alerts={rumAlerts.data} pageId={id} rumPage={pageQ.data.slug === "/" ? "home" : pageQ.data.kind === "productTemplate" ? "product" : pageQ.data.kind === "categoryTemplate" ? "category" : "page"} busy={busy} onRollback={(revisionId) => void rollback(revisionId)} />
        ) : null}
        {selected === index.root && index.nodes.get(index.root) ? (
          <PageBudget
            root={index.nodes.get(index.root)!.node} busy={busy} onPick={(sid) => select(sid, true)} onOps={(l, ops) => void change(l, ops)}
            onMeasure={() => new Promise<Sample | null>((resolve) => {
              const requestId = `perf${++artSeq.current}`;
              const timer = window.setTimeout(() => { if (perfWait.current?.requestId === requestId) perfWait.current = null; resolve(null); }, 6000);
              perfWait.current = { requestId, done: (s) => { window.clearTimeout(timer); resolve(s); } };
              send({ type: "perfSample", requestId });
            })}
          />
        ) : null}
        {selected === index.root && pageQ.data && (pageQ.data.kind ?? "page") === "page" ? <PageSettingsPanel key={pageQ.data.id} page={pageQ.data} langs={langs.enabled} /> : null}
        {selected === index.root && draft?.tree.root ? <VisualControlsPanel key={`visual:${index.root}`} node={draft.tree.root} targets={[...index.nodes.values()].filter(x => x.node.type !== "page").map(x => ({ id: x.node.id, label: x.node.name || x.node.type }))} busy={busy} onOps={(label, ops) => void change(label, ops)} onTest={event => send({ type: "testInteraction", event })} /> : null}
        {selected === index.root ? <ConvertAllPanel sections={oldOnPage.map((x) => x.section)} main={main} roseOf={roseOf} busy={busy} onConvert={() => convertOld(oldOnPage.map((x) => x.node.id))} /> : null}

        {selected === index.root && index.nodes.get(index.root) ? <PageCursorPanel root={index.nodes.get(index.root)!.node} busy={busy} onOps={(l, ops) => void change(l, ops)} /> : null}
        {selected === index.root && index.nodes.get(index.root) ? <PageSwitcherPanel root={index.nodes.get(index.root)!.node} lang={shopLang} busy={busy} onOps={(l, ops) => void change(l, ops)} fonts={treeFonts} onPreview={(i) => send({ type: "pt-studio-look", index: i })} /> : null}
        {selected === index.root ? (
          <label className="flex items-center justify-between gap-2 rounded-xl border border-white/8 p-3 text-xs" data-testid="studio-page-smooth">
            <span className="text-white/75">
              {tr("سكرول ناعم للصفحة كلها", "Smooth scrolling for the whole page")}
              <span className="block text-[10px] text-white/40">{tr("مش للي طالب حركة أقل بجهازه.", "Not for whoever asked their device for less motion.")}</span>
            </span>
            <input
              type="checkbox" disabled={busy} checked={index.nodes.get(index.root)?.node.props?.smooth === true}
              onChange={(e) => void change(tr("سكرول ناعم", "Smooth scrolling"), [{ op: "setProps", nodeId: index.root, props: { smooth: e.target.checked || undefined } }])}
            />
          </label>
        ) : null}

        <div className="flex flex-wrap gap-1">
          <button type="button" onClick={zoomToSelected} className="rounded-lg bg-white/6 px-2 py-1 text-xs hover:bg-white/10">{tr("تكبير على المحدد", "Zoom to selection")}</button>
          {parentOf(selected) ? <button type="button" onClick={() => select(parentOf(selected), true)} className="rounded-lg bg-white/6 px-2 py-1 text-xs hover:bg-white/10">{tr("الأب (Esc)", "Parent (Esc)")}</button> : null}
        </div>
      </div>
    );
  };

  // The page's own items, in order, with the rose scenes that show without a place yet.
  const topItems = (() => {
    // Each scene just before the page item it shows above (in the order they show).
    const keyed = pageKids.map((n, i) => ({ id: n.id, k: i }));
    shapes
      .filter((s) => s.id.startsWith("block:"))
      .sort((a, b) => a.box.y - b.box.y)
      .forEach((s, j) => keyed.push({ id: s.id, k: indexAt(s.id) - 0.5 + j * 1e-3 }));
    return keyed.sort((a, b) => a.k - b.k).map((x) => x.id);
  })();
  /** What's measured inside an old section, scene, field or piece (not the tree's own elements). */
  const piecesOf = (sid: string) => shapes.filter((s) => s.parentId === sid && extras.has(s.id) && extras.get(s.id)!.kind !== "block").map((s) => s.id);
  // The rows under an item that's open: its fields and pieces, and theirs while one of them is open.
  const pieceRows = (sid: string, depth: number, pick: (sid: string) => void): React.ReactNode[] => {
    const kids = piecesOf(sid).filter(k => !layerMatch || layerMatch.has(k));
    const shown = kids.length > 40 && !kids.some((k) => selPath.includes(k)) ? kids.slice(0, 40) : kids;
    const rows = shown.flatMap((f) => [
      <button
        key={f}
        type="button"
        onClick={() => pick(f)}
        onMouseEnter={() => setHovered(f)}
        onMouseLeave={() => setHovered(null)}
        className={`flex w-full truncate rounded-md py-0.5 pe-2 text-start text-[11px] ${selected === f ? "bg-accent-500/25 text-white" : hovered === f ? "bg-white/6 text-white" : "text-white/55 hover:bg-white/4"}`}
        style={{ paddingInlineStart: 20 + depth * 12 }}
        data-testid="studio-layer"
        data-node={f}
      >
        {label(f)}
      </button>,
      ...(selPath.includes(f) ? pieceRows(f, depth + 1, pick) : []),
    ]);
    if (shown.length < kids.length) rows.push(<p key={`${sid}-more`} className="py-0.5 text-[10px] text-white/30" style={{ paddingInlineStart: 20 + depth * 12 }}>+{kids.length - shown.length}</p>);
    return rows;
  };
  const dropOn = (target: string) => {
    const from = dragged.current;
    dragged.current = null;
    if (!from || from === target) return;
    const to = pageKids.findIndex((n) => n.id === target);
    const at = to >= 0 ? to : indexAt(target);
    const block = from.startsWith("block:") ? from.slice(6) : index?.nodes.get(from)?.node.type === "roseBlock" ? String(index.nodes.get(from)!.node.props.block) : null;
    if (block) void run(tr("نقل", "Move"), [{ op: "placeBlock", block: block as "seasons", index: at }]);
    else if (pageKids.some((n) => n.id === from)) void run(tr("نقل", "Move"), [{ op: "move", nodeId: from, index: at }]);
  };
  /** A row dropped on another: the page's own items swap places; an element goes inside a place that takes it, else before the row. */
  const dropAny = (target: string) => {
    const from = dragged.current;
    if (!from || from === target || !index) {
      dragged.current = null;
      return;
    }
    const top = (x: string) => pageKids.some((n) => n.id === x) || x.startsWith("block:");
    if (top(from) && top(target)) return dropOn(target);
    dragged.current = null;
    const node = nodeOf(from);
    if (!node || !isFree(node.type)) return;
    if (canHold(index, target, node)) return moveTo(from, { parentId: target, index: index.nodes.get(target)!.children.filter((c) => c !== from).length });
    const t = index.nodes.get(target);
    if (t?.parentId && canHold(index, t.parentId, node)) moveTo(from, { parentId: t.parentId, index: index.nodes.get(t.parentId)!.children.filter((c) => c !== from).indexOf(target) });
  };
  // The layers' search: rows whose name, kind or words match, and the rows above them.
  const layerMatch = (() => {
    const q = layerFind.trim().toLowerCase();
    if (!q || !index) return null;
    const hit = new Set<string>();
    for (const [nid] of index.nodes) {
      if (!label(nid).toLowerCase().includes(q)) continue;
      for (let at: string | null = nid; at; at = index.nodes.get(at)?.parentId ?? null) hit.add(at);
    }
    for (const [nid] of extras) if (label(nid).toLowerCase().includes(q)) pathTo(index, nid, up).forEach(pid => hit.add(pid));
    return hit;
  })();
  const rowTools = { locked, chosen, match: layerMatch, hidden: hiddenHere, onLock: toggleLock, onHide: toggleHidden, onRename: rename };
  const layersList = (pick: (sid: string, add?: boolean) => void) => (
    <div>
      <input
        type="search" value={layerFind} onChange={(e) => setLayerFind(e.target.value)} placeholder={tr("دوّر بالطبقات", "Find in the layers")}
        className="mb-1.5 w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1 text-xs text-white" data-testid="studio-layer-find"
      />
      <button type="button" onClick={() => pick(index!.root)} className={`flex w-full rounded-md px-2 py-1 text-start text-xs ${selected === index!.root ? "bg-accent-500/25 text-white" : "text-white/70 hover:bg-white/4"}`} data-testid="studio-layer" data-node={index!.root}>
        {typeLabel("page")}
      </button>
      {[...extras].filter(([, extra]) => extra.kind === "region").filter(([sid]) => !layerMatch || layerMatch.has(sid)).map(([sid]) => <div key={sid}>
        <button type="button" className={`w-full rounded-md px-3 py-2 text-start text-xs ${selected === sid ? "bg-accent-500/25" : "text-white/70"}`} data-testid="studio-layer" data-node={sid} onClick={() => pick(sid)}>{label(sid)}</button>
        {selPath.includes(sid) || layerMatch ? pieceRows(sid, 1, pick) : null}
      </div>)}
      {topItems.filter((sid) => !layerMatch || layerMatch.has(sid)).map((sid) => {
        const n = index!.nodes.get(sid)?.node;
        const sec = n?.type === "legacy" ? sectionOf(String(n.props.sectionId)) : undefined;
        const open = selPath.includes(sid);
        return (
          <div key={sid} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); dropAny(sid); }}>
            <button
              type="button"
              draggable
              onDragStart={() => (dragged.current = sid)}
              onClick={(e) => pick(sid, e.shiftKey)}
              onMouseEnter={() => setHovered(sid)}
              onMouseLeave={() => setHovered(null)}
              className={`flex w-full cursor-grab items-center gap-1.5 truncate rounded-md py-1 pe-2 ps-5 text-start text-xs ${selected === sid || chosen.includes(sid) ? "bg-accent-500/25 text-white" : hovered === sid ? "bg-white/6 text-white" : "text-white/70 hover:bg-white/4"} ${sec && !sec.isVisible ? "opacity-45" : ""}`}
              data-testid="studio-layer"
              data-node={sid}
            >
              <span className="shrink-0 text-white/30">⋮⋮</span>
              <span className="truncate">{label(sid)}</span>
              {sec && !sec.isVisible ? <span className="ms-auto shrink-0 text-[10px]">{tr("مخفي", "Hidden")}</span> : null}
            </button>
            {n && n.type !== "legacy" ? (
              <Layers index={index!} id={sid} selected={selected} hovered={hovered} sectionTypes={sectionTypes} onPick={pick} onHover={setHovered} onDragStart={(x) => (dragged.current = x)} onDropOn={dropAny} depth={2} childrenOnly tools={rowTools} parts={(owner, depth) => selPath.includes(owner) || layerMatch ? pieceRows(owner, depth, pick) : null} />
            ) : null}
            {open ? pieceRows(sid, 1, pick) : null}
          </div>
        );
      })}
    </div>
  );

  // The Add panel: what's added goes before, after or inside the selection (see insert.ts).
  const addTarget = (() => {
    if (!index || !selected || selected === index.root) return tr("آخر الصفحة", "at the end of the page");
    const c = insertCtx((x) => `__${x}`);
    const n = index.nodes.get(selected);
    // Beside the tree's own elements; beside (or over) the page item around anything else.
    const beside = n && isFree(n.node.type) && n.parentId !== index.root ? selected : (c && pageItemOf(c, selected)) || selected;
    const what = `«${label(addWhereNow === "inside" ? (n && isFree(n.node.type) ? selected : beside) : beside)}»`;
    return addWhereNow === "before" ? `${tr("قبل", "before")} ${what}` : addWhereNow === "after" ? `${tr("بعد", "after")} ${what}` : `${tr("جوّا أو فوق", "inside or over")} ${what}`;
  })();
  // …and the thing on the page it goes beside (or into), for the mark the page shows while the Add panel is open.
  const addAnchor = (() => {
    if (!index || !selected || selected === index.root) return null;
    const c = insertCtx((x) => `__${x}`);
    const n = index.nodes.get(selected);
    const beside = n && isFree(n.node.type) && n.parentId !== index.root ? selected : (c && pageItemOf(c, selected)) || selected;
    return addWhereNow === "inside" ? (n && isFree(n.node.type) ? selected : beside) : beside;
  })();
  // Motion from the Add panel goes on the selected element, or on the selected part of a section or scene.
  const motionNode = selFree ?? (lookTarget && lookTarget.kind !== "box" ? lookSel : null);

  // Templates (studio/templates): built for the shown theme's kind of store, drawn in its colours, with the store's own photos.
  const shownThemeInfo = withOwnedTheme(themesQ.data?.themes ?? [], settings.data?.header).find((t) => t.id === (themePreview ?? currentTheme));
  const ownedDesign = (settings.data?.header as { storeDesign?: { mode?: string; homeId?: string; headerId?: string; footerId?: string } } | null)?.storeDesign;
  const templateFamily = isFamily(shownThemeInfo?.family) ? shownThemeInfo.family : "fashion";
  const templateColours = shownThemeInfo ? coloursOf(shownThemeInfo.palettes?.[shownThemeMode ?? shownThemeInfo.mode]) : ROSE_COLOURS;
  // The store's pack (the applied kit over its theme's): templates, new 3D models and the icon picker follow it.
  const storeKit = useMemo(() => storeKitOf(settings.data?.header, shownThemeInfo?.kit, null), [settings.data?.header, shownThemeInfo?.kit]);
  const templateKit = useMemo(() => templateKitOf(storeKit), [storeKit]);
  const productPics = useQuery({
    queryKey: ["template-pictures"],
    queryFn: async () => (await listProducts("active")).map((p) => p.summary?.thumbUrl).filter((u): u is string => typeof u === "string" && u.startsWith("https://")).slice(0, 12),
    enabled: templatesOpen,
    staleTime: 300_000,
  });
  const pageItemNode = (() => {
    const c = index && selected && selected !== index.root ? insertCtx((x) => `__${x}`) : null;
    const item = c ? pageItemOf(c, selected) : null;
    return item ? index?.nodes.get(item)?.node ?? null : null;
  })();
  // The rose design (the store that picked it) draws old sections its own way: the home's
  // first HERO is its opening (it stays), the rest take the rose look that converting leaves behind.
  const roseDesign = wearsRose(settings.data?.header);
  const roseOf = (s: OldSection): RoseRole | undefined => (!roseDesign ? undefined : pageQ.data?.slug === "/" && s.id === heroSection?.id ? "opening" : "look");
  /** The page's old sections (the old editor's), in order, with their data. */
  const oldOnPage = pageKids.flatMap((n) => {
    const section = n.type === "legacy" ? sectionOf(String(n.props.sectionId)) : undefined;
    return section ? [{ node: n, section: section as OldSection }] : [];
  });
  /** Old sections turned into new ones in their places, as one change (Undo brings them back); the ones that can't stay. */
  const convertOld = (nodeIds: string[]) => {
    if (!index) return;
    const ids = makeIds();
    const ops: PagesAPI.PageDraftOp[] = [];
    let first: string | null = null;
    let kept = 0;
    for (const { node, section } of oldOnPage) {
      if (!nodeIds.includes(node.id)) continue;
      const r = convertSection(section, main, ids, roseOf(section));
      if (!r.ok) {
        kept++;
        continue;
      }
      // In its place: the new one goes in before it, then the old one goes to the bin.
      ops.push({ op: "insert", parentId: index.root, index: pageKids.indexOf(node), node: r.node }, { op: "remove", nodeId: node.id });
      first ??= r.node.id;
    }
    if (!ops.length) return void toast.error(tr("ولا قسم بيتحوّل هون", "No section here can be turned"));
    void change(tr("لعناصر جديدة", "To new elements"), ops, first);
    if (kept) toast.success(tr(`انحوّلوا، و${kept} ضلّوا أقسام قديمة`, "Turned; {0} stay old sections", [kept]));
  };
  /** A template's sections (or popup) after the selection's page item, or at the page's end: one change. */
  const placeTemplate = (nodes: PagesAPI.PageTreeNode[], where: UseWhere, name: string) => {
    if (!index || !nodes.length) return;
    // A shop or cart template brings its own catalogue or cart parts: the page items that hold the ones already
    // here make way for it (a page keeps each of them once), and the template goes where the first of them was.
    const typesIn = (n: PagesAPI.PageTreeNode): string[] => [n.type, ...(n.children ?? []).flatMap(typesIn)];
    const incoming = new Set(nodes.flatMap(typesIn).filter((t) => COMMERCE_TYPES.has(t)));
    const replaced = incoming.size ? pageKids.filter((k) => typesIn(k).some((t) => incoming.has(t))) : [];
    const firstGone = replaced.length ? pageKids.findIndex((k) => k.id === replaced[0].id) : -1;
    const at = firstGone >= 0 ? firstGone : where === "here" ? pageSpot() : (index.nodes.get(index.root)?.children.length ?? 0);
    void change(name, [
      ...replaced.map((k): PagesAPI.PageDraftOp => ({ op: "remove", nodeId: k.id })),
      ...nodes.map((node, i): PagesAPI.PageDraftOp => ({ op: "insert", parentId: index.root, index: at + i, node })),
    ], nodes[0].id);
  };
  /**
   * A dynamic theme on the page (templates/dynamic.ts): its sections in place of the page's (or after them) and the
   * page's look switcher, in one step back. Its words come in the three languages: each look's are its own.
   */
  const placeDynamicTheme = (theme: DynamicTheme, where: DynamicWhere) => {
    const root = index?.nodes.get(index.root)?.node;
    if (!index || !root) return;
    const built = buildDynamicTheme(theme, { lang: shopLang, fam: templateFamily, ids: makeIds(), pics: productPics.data ?? [], all: true, kit: templateKit });
    const gone = where === "replace" ? pageKids : [];
    const at = where === "replace" ? 0 : pageKids.length;
    setDynamicOpen(false);
    void change(say("ثيم ديناميكي|Dynamic theme|ערכה דינמית"), [
      ...gone.map((k): PagesAPI.PageDraftOp => ({ op: "remove", nodeId: k.id })),
      ...built.nodes.map((node, i): PagesAPI.PageDraftOp => ({ op: "insert", parentId: index.root, index: at + i, node })),
      switcherOp(root, built.switcher as PageSwitcherSpec),
    ], built.nodes[0].id);
  };
  // What the editor adds of the store's own beside the Add panel's lists: the product page's own block, lists from the
  // store's collections, its main components, and the blocks it saved.
  const addProductDetail = pageQ.data?.kind === "productTemplate" ? (
      <div className="mt-4 space-y-1" data-testid="add-product-detail">
        <div className="px-1 text-xs font-medium text-white/70">🛍 {say("صفحة المنتج|The product page|דף המוצר")}</div>
        <button type="button" className="w-full rounded-lg bg-white/4 px-2 py-1.5 text-start text-xs hover:bg-white/8 disabled:opacity-40" disabled={busy} onClick={() => addNode({ id: makeIds()("pd"), type: "productDetail", props: {} }, addWhereNow, selected, undefined, say("تفاصيل المنتج|Product details|פרטי המוצר"))} data-testid="add-product-detail-button">{say("صور المنتج وألوانه ومقاساته وزر السلة|The product's pictures, colours, sizes and cart button|תמונות, צבעים, מידות וכפתור הסל")}</button>
        <p className="px-1 text-[11px] leading-5 text-white/40">{say("أي عنوان أو نص أو صورة بتقدر تربطها بإسم المنتج أو سعره أو وصفه (◆ من لوحة العنصر).|Any heading, text or picture can connect to the product's name, price or description (◆ in the element's panel).|כל כותרת, טקסט או תמונה יכולים להתחבר לשם, מחיר או תיאור המוצר.")}</p>
      </div>
    ) : null;
  const addCollections = collectionsQ.data?.length ? (
      <div className="mt-4 space-y-1" data-testid="add-collection-lists">
        <div className="px-1 text-xs font-medium text-white/70">▦ {say("قوائم من المجموعات|Collection lists|רשימות מאוספים")}</div>
        {collectionsQ.data.map((c) => (
          <button key={c.id} type="button" className="flex w-full items-center justify-between gap-2 rounded-lg bg-white/4 px-2 py-1.5 text-start text-xs hover:bg-white/8 disabled:opacity-40" disabled={busy} onClick={() => addNode(newCollectionList(c, shopLang, makeIds()), addWhereNow, selected, undefined, say("قائمة من مجموعة|Collection list|רשימה מאוסף"))} data-testid={`add-list-${c.slug}`}>
            <span className="truncate">{c.name[shopLang] || c.name.ar || c.name.en || c.slug}</span><span className="shrink-0 text-[10px] text-white/40" dir="ltr">{c.published}</span>
          </button>
        ))}
      </div>
    ) : null;
  const addComponents = componentsQ.data?.length ? (
      <div className="mt-4 space-y-1" data-testid="add-components">
        <div className="px-1 text-xs font-medium text-white/70">◇ {say("المكوّنات الرئيسية|Main components|רכיבים ראשיים")}</div>
        {componentsQ.data.filter((c) => c.id !== id).map((c) => (
          <button key={c.id} type="button" className="flex w-full items-center justify-between gap-2 rounded-lg bg-white/4 px-2 py-1.5 text-start text-xs hover:bg-white/8 disabled:opacity-40" disabled={busy} onClick={() => addNode(newInstance(c, makeIds()), addWhereNow, selected, undefined, say("نسخة من مكوّن|Component instance|מופע רכיב"))} data-testid={`add-component-${c.id}`}>
            <span className="truncate">{c.name}</span><span className="shrink-0 text-[10px] text-white/40">{c.variants.length > 1 ? say(`${c.variants.length} نسخ|${c.variants.length} variants|${c.variants.length} גרסאות`) : ""}</span>
          </button>
        ))}
      </div>
    ) : null;
  const addMyBlocks = pageQ.data?.kind === "block" ? null : (
      <div className="mt-4">
        <MyBlocks busy={busy} onLink={(b) => void addBlock(b, true)} onCopy={(b) => void addBlock(b, false)} onDelete={(b) => setAsking({ kind: "deleteBlock", block: b })} />
      </div>
    );
  const addPanel = () => (
    <>
    {addDoors ? null : <button
      type="button"
      disabled={busy || !index}
      onClick={() => setTemplatesOpen(true)}
      className="mb-3 flex w-full items-center gap-2 rounded-xl border border-accent-400/40 bg-accent-500/15 px-3 py-2.5 text-start text-xs text-white hover:bg-accent-500/25 disabled:opacity-40"
      data-testid="studio-templates-open"
    >
      <span className="text-base" aria-hidden="true">▦</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{tr("معرض القوالب", "Templates gallery")}</span>
        <span className="block text-[10px] text-white/55">{tr("تصاميم المتجر الجديدة، أقسام وصفحات جاهزة", "New store designs, ready sections and pages")}</span>
      </span>
    </button>}
    <AddPanel
      doors={addDoors}
      onDoors={(on) => { const style: AddStyle = on ? "doors" : "list"; setAddStyle(style); saveAddStyle(style); }}
      onTemplates={index ? () => setTemplatesOpen(true) : undefined}
      extraStore={addDoors && (addProductDetail || addCollections) ? <>{addProductDetail}{addCollections}</> : undefined}
      extraMine={addDoors && (addComponents || addMyBlocks) ? <>{addComponents}{addMyBlocks}</> : undefined}
      where={addWhereNow}
      canWhere={whereOk}
      target={addTarget}
      busy={busy}
      can={(k) => canAdd(k, addWhereNow)}
      onWhere={setAddWhere}
      onAdd={(k) => addKind(k)}
      onDragKind={(k) => (adding.current = k)}
      onBrowse={() => setLibraryOpen(true)}
      onDynamic={() => setDynamicOpen(true)}
      onSplit={(w) => addSection(w, addWhereNow === "before" ? "before" : "after")}
      motionNode={motionNode}
      motion={motionNode?.motion as Motion | undefined}
      onMotion={(p) => {
        if (!motionNode) return;
        const op = motionOp(motionNode, togglePreset(motionNode.motion as Motion | undefined, p));
        if (motionNode === selFree) {
          playNext.current = motionNode.id;
          void change(p.label(), [op]);
        } else if (lookTarget) {
          playNext.current = lookTarget.target;
          lookChange(p.label(), [op]);
        }
      }}
    />
    {addDoors ? null : <>{addProductDetail}{addCollections}{addComponents}{addMyBlocks}</>}
    </>
  );
  /** The ready looks for the selected element: resting on one shows it in the frame, a click puts it on. */
  const looksPanel = () => {
    const node = selFree ?? lookSel;
    const part = !selFree && lookTarget;
    if (!node || node.type === "page") return <p className="px-2 py-4 text-xs leading-5 text-white/45" data-testid="studio-looks-pick">{selectedRegion ? tr("الهيدر والفوتر مشتركان بين كل صفحات المتجر. التعديل يتم من محرر الجزء نفسه.", "Header and footer are shared across the store. Edit their own document to update every page.") : tr("اختار عنصر عالصفحة (زر، صورة، عنوان، قسم…) لتشوف الأشكال الجاهزة اللي بتناسبه.", "Pick an element on the page (a button, a picture, a heading, a section…) to see the ready looks that suit it.")}</p>;
    const preview = (r: Ready | null) => {
      const next = r && r.kind !== "edge" && r.kind !== "entrance" ? withLook(node, screen, r) : null;
      if (part) send({ type: "previewPartStyle", target: part.target, look: next ? { kind: part.kind, style: next.style } : null });
      else send({ type: "previewStyle", node: next });
    };
    return (
      <LooksPanel
        key={node.id}
        node={node}
        part={Boolean(part)}
        label={label(selected!)}
        colours={templateColours}
        busy={busy}
        current={lastLook?.node === node.id ? lastLook.id : null}
        onRest={preview}
        onPick={(r: Ready) => {
          const ops = lookOps(node, screen, r, (svg) => decorArt(svg, true));
          preview(null);
          if (!ops.length) return;
          setLastLook({ node: node.id, id: r.id });
          const name = `${tr("شكل جاهز", "A ready look")}: ${r.name()}`;
          if (part) lookChange(name, ops.filter(op => op.op === "setStyle" || op.op === "setMotion"));
          else void change(name, ops);
        }}
      />
    );
  };
  const leftTabs = (
    <div className="mb-2 flex gap-1 rounded-xl bg-white/4 p-1" role="tablist" aria-label={tr("لوحة جانبية", "Side panel")}>
      {(["add", "layers", "looks", "styles"] as const).map((t) => (
        <button key={t} type="button" role="tab" aria-selected={leftTab === t} onClick={() => setLeftTab(t)} className={`flex-1 rounded-lg px-1.5 py-1.5 text-xs ${leftTab === t ? "bg-accent-500/30 text-white" : "text-white/60 hover:bg-white/6"}`} data-testid={`studio-tab-${t}`}>
          {t === "add" ? `+ ${tr("إضافة", "Add")}` : t === "layers" ? tr("الطبقات", "Layers") : t === "looks" ? tr("الأشكال", "Looks") : tr("الستايلات", "Styles")}
        </button>
      ))}
    </div>
  );

  /* ------------------------------------------------- a phone (phone.ts): one bar on top, one below, one sheet per job */
  const toggleDeep = () => {
    pointSelection.current.cancel();
    const next = !deepSelection;
    setDeepSelection(next);
    try { localStorage.setItem("studio.deepSelection", next ? "on" : "off"); } catch {}
    if (!next && selExtra?.kind === "detail") select(selExtra.owner.startsWith("r:") ? `region:${selExtra.owner.slice(2)}` : selPath.filter(pid => index!.nodes.has(pid)).at(-1) ?? null);
  };
  const openPageMotion = () => { setThemeOpen(false); setLeftTab("layers"); if (index) select(index.root, true); if (onePanel) { setAct("page"); setPanelOpen(true); } };
  const phoneHead = () => (
    <header className="flex items-center gap-1 border-b border-white/8 px-1.5 py-1" data-testid="studio-phone-head">
      <Link to="/admin/pages" className="grid h-11 w-10 shrink-0 place-items-center rounded-lg text-base text-white/70 hover:bg-white/6" aria-label={tr("الصفحات", "Pages")}>
        <span className="inline-block ltr:-scale-x-100">→</span>
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-sm font-semibold">{pageQ.data?.name ?? "…"}</h1>
        <span className={`block truncate text-[10px] leading-4 ${draft ? "text-amber-200" : "text-white/40"}`} data-testid="studio-draft-state">
          {busy ? tr("عم نحفظ…", "Saving…") : draft ? tr("مسودة محفوظة، مش منشورة", "Draft saved, not published") : tr("متل المنشور", "Same as published")}
        </span>
      </div>
      {editing ? (
        // Words are being written in the page: this keeps them and ends the writing (the page is told to, as it is
        // when something else is picked). A phone has no Esc or Enter to count on, and its keyboard may cover
        // the bar at the bottom.
        <button type="button" onClick={() => send({ type: "stopEdit" })} className="h-10 shrink-0 rounded-lg bg-accent-500 px-4 text-sm font-medium text-white" data-testid="studio-write-done">✓ {say("تم|Done|סיום")}</button>
      ) : (
      <>
      <button type="button" onClick={() => void undoLast()} disabled={!canUndo || busy} className="grid h-11 w-10 shrink-0 place-items-center rounded-lg text-lg text-white/80 hover:bg-white/6 disabled:opacity-30" aria-label={tr("تراجع", "Undo")} data-testid="studio-undo">↶</button>
      <button type="button" onClick={() => void redoLast()} disabled={!canRedo || busy} className="grid h-11 w-10 shrink-0 place-items-center rounded-lg text-lg text-white/80 hover:bg-white/6 disabled:opacity-30" aria-label={tr("إعادة", "Redo")} data-testid="studio-redo">↷</button>
      <button type="button" onClick={() => void askPublish()} disabled={!canPublish || !draft || busy || labShown === "waiting"} className="h-10 shrink-0 rounded-lg bg-accent-500 px-3 text-sm font-medium text-white disabled:opacity-30" data-testid="studio-publish">{labShown === "waiting" ? "⏱" : tr("نشر", "Publish")}</button>
      <button type="button" onClick={() => (sheet && sheetView === "more" ? setSheet(false) : openSheet("more"))} aria-expanded={sheet && sheetView === "more"} className="grid h-11 w-10 shrink-0 place-items-center rounded-lg text-xl text-white/80 hover:bg-white/6" aria-label={say(SHEET_WORD.more)} data-testid="studio-more-toggle">⋯</button>
      </>
      )}
    </header>
  );
  const moreRow = "flex flex-wrap items-center gap-1.5";
  const moreBtn = (on = false) => `min-h-10 rounded-lg px-3 text-sm ${on ? "bg-accent-500/25 text-white" : "bg-white/6 text-white/80"} disabled:opacity-30`;
  const moreTitle = (words: string) => <h3 className="mb-1.5 text-[11px] font-semibold text-white/45">{words}</h3>;
  /** What the top bar has on a computer and a phone has no room for. */
  const moreSheet = () => (
    <div className="space-y-4" data-testid="studio-more">
      {/* The computer's «مساعدة» (plan ر8): the search for anything, the first-time card and its tours, and the editor «أساسي» or with «كل الخيارات». */}
      <section className="space-y-1" data-testid="studio-phone-help">
        <button type="button" onClick={() => { setSheet(false); setCmdOpen(true); }} className={`flex w-full items-center gap-2 ${moreBtn()}`} data-testid="studio-cmd-open">
          <span aria-hidden="true">🔎</span> {say("شو بدك تعمل؟|What do you want to do?|מה תרצו לעשות?")}
        </button>
        {welcomeRow()}
      </section>
      <section>
        {moreTitle(say("شكل المحرر|The editor's layout|פריסת העורך"))}
        {modeRow()}
      </section>
      {pageQ.data && pageQ.data.kind !== "block" ? <div className="-mx-3 -mt-3 border-b border-white/8"><PagePublicationStatus key={id} page={pageQ.data} lang={shopLang} hasDraft={Boolean(draft)} canPublish={canPublish} /></div> : null}
      {pageQ.data?.kind === "block" ? (
        <p className="rounded-lg bg-amber-300/10 px-3 py-2 text-xs leading-5 text-amber-100" data-testid="studio-block-banner">
          ⧉ {tr("عم تعدّل بلوك محفوظ: نشره بيغيّر كل صفحة مربوط فيها.", "Editing a saved block: publishing it changes every page that links it.")}
          {fromPage ? <> <a href={`/studio/${encodeURIComponent(fromPage)}`} className="text-accent-300 underline">{tr("رجوع للصفحة", "Back to the page")}</a></> : null}
        </p>
      ) : null}
      {ownedDesign?.mode === "cms" ? (
        <section>
          {moreTitle(tr("أجزاء التصميم", "Design documents"))}
          <nav className={moreRow} aria-label={tr("أجزاء التصميم", "Design documents")}>
            {([["homeId", tr("الصفحة الرئيسية", "Home page")], ["headerId", tr("الهيدر", "Header")], ["footerId", tr("الفوتر", "Footer")]] as const).map(([key, name]) => ownedDesign[key] ? <Link key={key} to={`/studio/${ownedDesign[key]}`} aria-current={id === ownedDesign[key] ? "page" : undefined} className={`grid place-items-center ${moreBtn(id === ownedDesign[key])}`}>{name}</Link> : null)}
            <Link to="/setup" className={`grid place-items-center ${moreBtn()}`}>{tr("اختيار قالب آخر", "Choose another template")}</Link>
          </nav>
        </section>
      ) : null}
      <section>
        {moreTitle(tr("حجم الشاشة", "Screen size"))}
        <div className={moreRow} role="group" aria-label={tr("حجم الشاشة", "Screen size")}>
          {(Object.keys(DEVICES) as Device[]).map((k) => <button key={k} type="button" disabled={busy} onClick={() => setDevice(k)} aria-pressed={device === k} className={moreBtn(device === k)} data-testid="studio-device" data-device={k}>{DEVICES[k].label()}</button>)}
        </div>
      </section>
      {langs.enabled.length > 1 ? (
        <section>
          {moreTitle(tr("لغة الصفحة", "Page language"))}
          <div className={moreRow} role="group" aria-label={tr("لغة الصفحة", "Page language")}>
            {langs.enabled.map((l) => <button key={l} type="button" disabled={busy} onClick={() => setLang(l)} aria-pressed={shopLang === l} className={moreBtn(shopLang === l)}>{LANG_NAME[l]}</button>)}
          </div>
        </section>
      ) : null}
      <section>
        {moreTitle(say("العرض (وبإصبعين عالصفحة: تكبير وتحريك)|The view (two fingers on the page zoom and move it)|התצוגה (שתי אצבעות על הדף: זום והזזה)"))}
        <div className={moreRow} dir="ltr">
          <button type="button" disabled={busy || !layout} onClick={() => void reload()} className={moreBtn()} aria-label={tr("تحديث المعاينة", "Refresh preview")} data-testid="studio-refresh-view">↻</button>
          <button type="button" onClick={() => zoomBy(1 / 1.25)} className={moreBtn()} aria-label={tr("تصغير", "Zoom out")}>−</button>
          <button type="button" onClick={fit} className={moreBtn()} data-testid="studio-zoom">{Math.round(zoom * 100)}% · {say("ملاءمة|Fit|התאמה")}</button>
          <button type="button" onClick={() => zoomBy(1.25)} className={moreBtn()} aria-label={tr("تكبير", "Zoom in")}>+</button>
        </div>
      </section>
      <section>
        {moreTitle(tr("طريقة التحريك", "Positioning mode"))}
        <div className={moreRow}>
          {([["free", MOVE_NAMES.free()], ["flow", MOVE_NAMES.flow()]] as const).map(([mode, name]) => <button key={mode} type="button" disabled={busy} aria-pressed={canvasMode === mode} className={moreBtn(canvasMode === mode)} data-testid={`studio-canvas-mode-${mode}`} onClick={() => { cancelDrag(); setCanvasMode(mode); saveCanvasMode(mode); }}>{name}</button>)}
          <DragSettings prefs={dragPrefs} onChange={changeDragPrefs} />
        </div>
      </section>
      <section>
        {moreTitle(say("الصفحة|The page|הדף"))}
        <div className={moreRow}>
          <button type="button" onClick={toggleLive} aria-pressed={motionLive} className={moreBtn(motionLive)} data-testid="studio-motion-live">{motionLive ? "❚❚" : "▶"} {tr("الحركة", "Motion")}</button>
          <button type="button" disabled={!index} onClick={() => { openPageMotion(); openSheet("page"); }} className={moreBtn()} data-testid="studio-page-motion-open">{tr("حركة الصفحة", "Page motion")}</button>
          <button type="button" onClick={() => openSheet("look", "theme")} className={moreBtn()} data-testid="studio-theme-toggle">{tr("الثيم", "Theme")}</button>
          <button type="button" aria-pressed={deepSelection} className={moreBtn(deepSelection)} data-testid="studio-deep-selection" onClick={toggleDeep}>{DEEP_NAME()}</button>
          <div className="relative">
            <button type="button" onClick={() => setHistoryOpen((v) => !v)} disabled={(!canUndo && !canRedo) || busy} aria-expanded={historyOpen} className={moreBtn(historyOpen)} data-testid="studio-history-toggle">☰ {tr("السجل", "History")}</button>
            {historyOpen ? <HistoryList done={history.current.done.map((x) => x.label)} undone={history.current.undone.map((x) => x.label)} busy={busy} onBack={(n) => void stepHistory(-n)} onForward={(n) => void stepHistory(n)} onClose={() => setHistoryOpen(false)} /> : null}
          </div>
        </div>
      </section>
      <section>
        {moreTitle(say("المسودة والمتجر|The draft and the store|הטיוטה והחנות"))}
        <div className={moreRow}>
          {draft ? <button type="button" onClick={() => setAsking({ kind: "discard" })} disabled={busy} className={moreBtn()} data-testid="studio-discard">{tr("إلغاء المسودة", "Discard draft")}</button> : null}
          {origin && pageQ.data ? <a href={`${origin}${shopLang === langs.default ? "" : `/${shopLang}`}${pageQ.data.slug === "/" && shopLang !== langs.default ? "" : pageQ.data.slug}`} target="_blank" rel="noreferrer" className={`grid place-items-center text-accent-300 ${moreBtn()}`}>{tr("فتح بالمتجر", "Open in the store")} ↗</a> : null}
        </div>
      </section>
    </div>
  );
  /** The sheet over the canvas's lower part: one job at a time, above the bottom bar (which stays in reach). */
  const phoneSheet = () => {
    if (!sheet || !index) return null;
    return (
      <div
        className="fixed inset-x-0 z-50 flex flex-col rounded-t-2xl border-t border-white/10 bg-surface-950 shadow-2xl"
        style={{ bottom: "calc(3.5rem + env(safe-area-inset-bottom, 0px))", height: sheetTall ? "calc(100dvh - 7.25rem - env(safe-area-inset-bottom, 0px))" : "56dvh" }}
        data-testid="studio-sheet" data-view={sheetView} data-tall={sheetTall ? "" : undefined}
      >
        <div className="flex shrink-0 items-center gap-1 border-b border-white/8 ps-3 pe-1">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold" data-testid="studio-sheet-title">{sheetView === "add" && welcomeShown ? say("شو بدك تعمل اليوم؟|What do you want to do today?|מה תרצו לעשות היום?") : <><span aria-hidden="true">{SHEET_ICON[sheetView]}</span> {say(SHEET_WORD[sheetView])}</>}</span>
          <button type="button" onClick={() => setSheetTall((v) => !v)} aria-pressed={sheetTall} className="grid h-11 w-11 place-items-center rounded-lg text-white/60 hover:bg-white/6" aria-label={sheetTall ? say("صغّر اللوحة|Make the sheet smaller|הקטנת הלוח") : say("كبّر اللوحة|Make the sheet bigger|הגדלת הלוח")} data-testid="studio-sheet-size">{sheetTall ? "▾" : "▴"}</button>
          <button type="button" onClick={() => setSheet(false)} className="grid h-11 w-11 place-items-center rounded-lg text-xl text-white/60 hover:bg-white/6" aria-label={tr("إغلاق", "Close")} data-testid="studio-sheet-close">×</button>
        </div>
        {/* Keyed by the job: each one starts from its top. */}
        <div key={sheetView} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 text-sm" data-testid="studio-sheet-body">
          {sheetView === "edit" || sheetView === "page" ? (
            selected || sheetView === "page" ? (
              <>
                <InspectorJump watch={`${selected ?? ""}:${focus?.id ?? ""}`} sections fold tabs active={foldOpen} onActive={setInspGroup} onGroups={setInspGroups} ask={inspAsk} />
                {sheetView === "page" && ownedDesign?.mode === "cms" ? <div className="mb-3">{designDocs(true)}</div> : null}
                <InspectorFold.Provider value={foldState}>{inspector()}</InspectorFold.Provider>
              </>
            ) : (
              // Nothing picked: how to pick, and the page's own settings a press away.
              <div className="space-y-3 text-xs leading-6 text-white/55" data-testid="studio-sheet-nothing">
                <p>{say("اكبس على أي إشي بالصفحة لتعدّله: كلام، صورة، زر، قسم. شريط تحت الصفحة بيصير فيه اللي بينعمل فيه كل يوم.|Tap anything on the page to edit it: words, a picture, a button, a section. The bar under the page then has what is done to it every day.|הקישו על כל דבר בדף כדי לערוך אותו: מילים, תמונה, כפתור, מקטע. הסרגל מתחת לדף יציג את מה שעושים בו כל יום.")}</p>
                <button type="button" onClick={() => phoneTab("page")} className={moreBtn()} data-testid="studio-sheet-page">⚙ {say("إعدادات الصفحة|The page's settings|הגדרות הדף")}</button>
              </div>
            )
          ) : sheetView === "add" ? (
            welcomeShown ? <WelcomeCard onTask={startTour} onClose={laterWelcome} back={say("بترجع من «⋯» فوق.|It comes back from «⋯» at the top.|חוזר מ«⋯» למעלה.")} /> : addPanel()
          ) : sheetView === "look" ? (
            <>
              {lookTabs}
              {lookTab === "theme" ? themePanel() : lookTab === "looks" ? looksPanel() : (
                <>
                  {siteOpen ? <div className="mb-3 border-b border-white/8 pb-3">{siteInspector()}</div> : null}
                  <VariablesPanel api={dt} canPublish={canPublish} />
                  <div className="my-3 border-t border-white/8" />
                  <SiteStylesList ss={ss} selected={siteSel} canPublish={canPublish} onPick={setSiteSel} />
                </>
              )}
            </>
          ) : sheetView === "more" ? (
            moreSheet()
          ) : focus && nodeOf(focus.id) ? (
            focusSide()
          ) : (
            layersList((sid) => {
              select(sid, true);
              setSheet(false);
            })
          )}
        </div>
      </div>
    );
  };
  /** Under the canvas: what is selected (or how to select), and the five jobs. Its height never changes, so the frame above it doesn't either. */
  const phoneBar = () => (
    <nav className="shrink-0 border-t border-white/8 bg-surface-950 pb-[env(safe-area-inset-bottom)]" aria-label={say(SHEET_WORD.more)} data-testid="studio-phone-bar">
      <div className="flex h-11 items-center gap-1.5 px-2 text-xs" data-testid="studio-bar">
        {selected && index ? (
          <>
            <span className={`min-w-0 truncate font-medium ${barDocked && barList.length ? "max-w-[24%] shrink-0" : "flex-1"}`} data-testid="studio-bar-name">{label(selected)}</span>
            {/* What is picked, its everyday actions (the computer's bar on the element, plan ر8): written in place (a
                finger has no double-click to count on), its picture, its colour, its place, a copy, out, «⋯» all its
                settings. They scroll sideways when the phone is narrower than them. */}
            {barDocked && barList.length ? (
              <ElementBar
                dock key={selected} node={selected} acts={barList} box={NO_BOX} area={canvas} mod={modKey()} name={label(selected)}
                run={barRun} basics={barBasics} colours={barColours(barNode?.type)} link={selFree ? linkOf(selFree.type) : []} size={barSize}
              />
            ) : null}
            {parentOf(selected) ? <button type="button" onClick={() => select(parentOf(selected), true)} className="h-9 shrink-0 rounded-lg bg-white/6 px-2" title={say("اختار اللي حاويه|Pick what holds it|בחירת מה שמכיל אותו")} aria-label={say("الأب|Parent|הורה")} data-testid="studio-bar-parent">↰<span className="hidden min-[480px]:inline"> {say("الأب|Parent|הורה")}</span></button> : null}
            <button type="button" onClick={() => select(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/6" aria-label={say("إلغاء التحديد|Deselect|ביטול הבחירה")} data-testid="studio-bar-clear">✕</button>
          </>
        ) : (
          <span className="min-w-0 flex-1 truncate text-white/45" data-testid="studio-bar-hint">{say("اكبس على أي شي بالصفحة لتختاره. إصبع واحد بيحرّك الصفحة، وإصبعين بيكبّروها.|Tap anything on the page to select it. One finger scrolls the page, two zoom it.|הקישו על כל דבר בדף כדי לבחור. אצבע אחת גוללת, שתיים מגדילות.")}</span>
        )}
      </div>
      <div className="grid grid-cols-5">
        {PHONE_TABS.map((v) => {
          const on = sheet && sheetView === v;
          return (
            <button key={v} type="button" aria-pressed={on} onClick={() => phoneTab(v)} className={`flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] leading-3 ${on ? "text-white" : "text-white/65"}`} data-testid={`studio-phone-tab-${v}`} data-act={v}>
              <span className={`grid h-7 w-12 place-items-center rounded-full text-base ${on ? "bg-accent-500/30" : ""}`} aria-hidden="true">{SHEET_ICON[v]}</span>
              <span className="max-w-full truncate px-0.5">{say(SHEET_WORD[v])}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );

  if (treeQ.isError || pageQ.isError) {
    return <Shell><p className="p-8 text-sm text-red-300">{tr("ما انفتحت الصفحة", "The page didn't open")}: {getApiErrorMessage(treeQ.error ?? pageQ.error)}</p></Shell>;
  }

  /* --------------------------------- the top bar (calmBar.tsx): each control once, drawn calm or all at once as before */
  const calm = barStyle === "calm" && !phone;
  const setBar = (style: BarStyle) => { setBarMenu(null); setBarStyle(style); saveBar(style); };
  const deviceGroup = (
    <div className="flex flex-wrap items-center gap-0.5" role="group" aria-label={tr("حجم الشاشة", "Screen size")}>
      {(Object.keys(DEVICES) as Device[]).map((k) => (
        <button key={k} type="button" disabled={busy} onClick={() => setDevice(k)} aria-pressed={device === k} className={`rounded-lg px-2 py-1 text-xs ${device === k ? "bg-accent-500/25 text-white" : "text-white/60 hover:bg-white/6"}`} data-device={k}>
          {DEVICES[k].label()}
        </button>
      ))}
    </div>
  );
  const langGroup = langs.enabled.length > 1 ? (
    <div className="flex items-center gap-1" role="group" aria-label={tr("لغة الصفحة", "Page language")}>
      {langs.enabled.map((l) => (
        <button key={l} type="button" disabled={busy} onClick={() => setLang(l)} aria-pressed={shopLang === l} className={`rounded-lg px-2 py-1 text-xs ${shopLang === l ? "bg-white/12 text-white" : "text-white/55 hover:bg-white/6"}`} data-lang={l}>
          {LANG_NAME[l]}
        </button>
      ))}
    </div>
  ) : null;
  const viewTools = (
    <div className="flex items-center gap-1" dir="ltr">
      <button type="button" disabled={busy || !layout} onClick={() => void reload()} className="h-7 w-7 rounded-lg text-white/70 hover:bg-white/6 disabled:opacity-30" aria-label={tr("تحديث المعاينة", "Refresh preview")} title={tr("تحديث المعاينة", "Refresh preview")} data-testid="studio-refresh-view">↻</button>
      <button type="button" onClick={() => zoomBy(1 / 1.25)} className="h-7 w-7 rounded-lg text-white/70 hover:bg-white/6" aria-label={tr("تصغير", "Zoom out")}>−</button>
      <button type="button" onClick={fit} className="min-w-14 rounded-lg px-1 text-xs text-white/80 hover:bg-white/6" title={tr("ملاءمة (Ctrl+0)", "Fit (Ctrl+0)")} data-testid="studio-zoom">
        {Math.round(zoom * 100)}%
      </button>
      <button type="button" onClick={() => zoomBy(1.25)} className="h-7 w-7 rounded-lg text-white/70 hover:bg-white/6" aria-label={tr("تكبير", "Zoom in")}>+</button>
    </div>
  );
  const modeGroup = (
    <div className="flex shrink-0 gap-1 rounded-lg bg-white/5 p-0.5" role="group" aria-label={tr("طريقة التحريك", "Positioning mode")}>
      {([["free", MOVE_NAMES.free()], ["flow", MOVE_NAMES.flow()]] as const).map(([mode, label]) => <button key={mode} type="button" disabled={busy} aria-pressed={canvasMode === mode} className={`h-7 rounded-sm px-2 text-xs ${canvasMode === mode ? "bg-accent-500/30 text-white" : "text-white/60"}`} title={mode === "free" ? say("اسحب العناصر لأي مكان بحرية|Drag things anywhere you like|גררו רכיבים לכל מקום") : say("العناصر بتضل بصفوف وأعمدة مرتّبة|Things stay in tidy rows and columns|הרכיבים נשארים בשורות ועמודות")} data-testid={`studio-canvas-mode-${mode}`} onClick={() => { cancelDrag(); setCanvasMode(mode); saveCanvasMode(mode); }}>{label}</button>)}
    </div>
  );
  const deepButton = <button type="button" aria-pressed={deepSelection} className={`h-7 rounded-lg px-2 text-xs ${deepSelection ? "bg-accent-500/20" : ""}`} title={say("الكبسة بتختار أعمق عنصر تحت الماوس|A click picks the innermost thing under the mouse|לחיצה בוחרת את הרכיב הפנימי ביותר")} data-testid="studio-deep-selection" onClick={toggleDeep}>{DEEP_NAME()}</button>;
  const pickButton = <button type="button" disabled={!layout} className="h-7 rounded-lg px-2 text-xs" title={say("قائمة بكل العناصر تحت الماوس لتختار منها|A list of everything under the mouse to pick from|רשימה של כל מה שמתחת לעכבר")} data-testid="studio-pick-objects" onClick={event => { const p = last.current?.p ?? (selShape ? { x: selShape.box.x + selShape.box.w / 2, y: selShape.box.y + selShape.box.h / 2 } : { x: frameBox.x + frameBox.w / 2, y: frameBox.y + 60 }); const r = event.currentTarget.getBoundingClientRect(); pickPoint(p, candidates => setMenu({ x: r.left, y: r.bottom + 4, candidates })); }}>{PICK_NAME()}</button>;
  const shortcutsButton = (asRow = false) => (
    <button type="button" className={asRow ? MENU_ROW : "h-7 rounded-lg px-2 text-xs hover:bg-white/8"} title={say("اختصارات المحرر (?)|Editor shortcuts (?)|קיצורי העורך (?)")} aria-label={say("اختصارات المحرر|Editor shortcuts|קיצורי העורך")} onClick={() => { setBarMenu(null); setKeysOpen(true); }} data-testid="studio-shortcuts-open">
      {asRow ? <MenuRowText icon="⌨" name={say("اختصارات المحرر|Editor shortcuts|קיצורי העורך")} hint={say("كل اختصارات لوحة المفاتيح، بكبسة ?|Every keyboard shortcut, also with ?|כל קיצורי המקלדת, גם עם ?")} /> : "⌨"}
    </button>
  );
  const undoButton = <button type="button" onClick={() => void undoLast()} disabled={!canUndo || busy} className="h-7 rounded-lg px-2 text-xs text-white/75 hover:bg-white/6 disabled:opacity-30" title="Ctrl+Z" data-testid="studio-undo">↶ {tr("تراجع", "Undo")}</button>;
  const redoButton = <button type="button" onClick={() => void redoLast()} disabled={!canRedo || busy} className="h-7 rounded-lg px-2 text-xs text-white/75 hover:bg-white/6 disabled:opacity-30" title="Ctrl+Shift+Z" data-testid="studio-redo">↷ {tr("إعادة", "Redo")}</button>;
  const historyControl = (
    <div className="relative">
      <button type="button" onClick={() => setHistoryOpen((v) => !v)} disabled={(!canUndo && !canRedo) || busy} aria-expanded={historyOpen} className="h-7 rounded-lg px-2 text-xs text-white/75 hover:bg-white/6 disabled:opacity-30" title={say("كل الخطوات: رجوع لأي وحدة منهم|Every step: go back to any of them|כל הצעדים: חזרה לכל אחד מהם")} data-testid="studio-history-toggle">☰ {tr("السجل", "History")}</button>
      {historyOpen ? (
        <HistoryList
          done={history.current.done.map((x) => x.label)}
          undone={history.current.undone.map((x) => x.label)}
          busy={busy}
          onBack={(n) => void stepHistory(-n)}
          onForward={(n) => void stepHistory(n)}
          onClose={() => setHistoryOpen(false)}
        />
      ) : null}
    </div>
  );
  const liveButton = <button type="button" onClick={toggleLive} aria-pressed={motionLive} title={tr("تشغيل كل الحركة بالصفحة", "Play all the motion on the page")} className={`h-7 rounded-lg px-2 text-xs ${motionLive ? "bg-accent-500/25 text-white" : "text-white/75 hover:bg-white/6"}`} data-testid="studio-motion-live">{motionLive ? "❚❚" : "▶"} {tr("الحركة", "Motion")}</button>;
  const pageMotionButton = (asRow = false) => (
    <button type="button" disabled={!index} onClick={() => { setBarMenu(null); openPageMotion(); }} className={asRow ? MENU_ROW : "h-7 rounded-lg px-2 text-xs text-white/75 hover:bg-white/6"} title={say("حركة الصفحة كلها: سكرول ناعم، دخول الأقسام…|Motion for the whole page: smooth scrolling, sections coming in…|תנועה לכל הדף: גלילה חלקה, כניסת מקטעים…")} data-testid="studio-page-motion-open">
      {asRow ? <MenuRowText icon="➜" name={tr("حركة الصفحة", "Page motion")} hint={say("سكرول ناعم، دخول الأقسام، وحركة للصفحة كلها|Smooth scrolling, sections coming in, motion for the whole page|גלילה חלקה, כניסת מקטעים ותנועה לכל הדף")} /> : tr("حركة الصفحة", "Page motion")}
    </button>
  );
  const themeButton = (asRow = false) => (
    <button type="button" onClick={() => { setBarMenu(null); toggleTheme(); }} aria-pressed={themeOpen} className={asRow ? `${MENU_ROW} ${themeOpen ? "bg-white/12" : ""}` : `h-7 rounded-lg px-2 text-xs ${themeOpen ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/6"}`} title={say("ألوان المتجر وخطوطه|The store’s colours and fonts|הצבעים והגופנים של החנות")} data-testid="studio-theme-toggle">
      {asRow ? <MenuRowText icon="🎨" name={tr("الثيم", "Theme")} hint={say("ألوان المتجر وخطوطه|The store’s colours and fonts|הצבעים והגופנים של החנות")} /> : tr("الثيم", "Theme")}
    </button>
  );
  const toggleTheme = () => {
    if (!onePanel) return setThemeOpen((v) => !v);
    if (act === "look" && lookTab === "theme" && panelOpen) return setAct(actBefore);
    setLookTab("theme"); setAct("look"); setPanelOpen(true);
  };
  const draftWords = busy ? tr("عم نحفظ…", "Saving…") : draft ? tr("مسودة محفوظة، مش منشورة", "Draft saved, not published") : tr("متل المنشور", "Same as published");
  const discardButton = (asRow = false) => (draft ? (
    <button type="button" onClick={() => { setBarMenu(null); setAsking({ kind: "discard" }); }} disabled={busy} className={asRow ? MENU_ROW : "h-7 rounded-lg px-2 text-xs text-white/60 hover:bg-white/6 disabled:opacity-30"} title={say("بيرمي التغييرات من آخر نشر|Throws away the changes since the last publish|מוחק את השינויים מאז הפרסום האחרון")} data-testid="studio-discard">
      {asRow ? <MenuRowText icon="↺" name={tr("إلغاء المسودة", "Discard draft")} hint={say("بيرمي التغييرات من آخر نشر|Throws away the changes since the last publish|מוחק את השינויים מאז הפרסום האחרון")} /> : tr("إلغاء المسودة", "Discard draft")}
    </button>
  ) : null);
  const publishButton = <button type="button" onClick={() => void askPublish()} disabled={!canPublish || !draft || busy || labShown === "waiting"} className="h-7 rounded-lg bg-accent-500 px-3 text-xs font-medium text-white disabled:opacity-30" data-testid="studio-publish">{labShown === "waiting" ? `⏱ ${tr("عم نفحص السرعة…", "Checking speed…")}` : tr("نشر", "Publish")}</button>;
  const storeHref = origin && pageQ.data ? `${origin}${shopLang === langs.default ? "" : `/${shopLang}`}${pageQ.data.slug === "/" && shopLang !== langs.default ? "" : pageQ.data.slug}` : "";
  const storeLink = (asRow = false) => (storeHref ? (
    <a href={storeHref} target="_blank" rel="noreferrer" className={asRow ? MENU_ROW : "rounded-lg px-2 py-1 text-xs text-accent-300 hover:bg-accent-500/10"} title={say("بيفتح الصفحة المنشورة بالمتجر|Opens the published page in the store|פותח את הדף שפורסם בחנות")} data-testid="studio-open-store">
      {asRow ? <MenuRowText icon="↗" name={tr("فتح بالمتجر", "Open in the store")} hint={say("الصفحة المنشورة، بتبويب جديد|The published page, in a new tab|הדף שפורסם, בלשונית חדשה")} /> : <>{tr("فتح بالمتجر", "Open in the store")} ↗</>}
    </a>
  ) : null);
  const publication = pageQ.data && !phone ? <PagePublicationStatus key={id} page={pageQ.data} lang={shopLang} hasDraft={Boolean(draft)} canPublish={canPublish} onAttention={setPubAttention} /> : null;
  const pagesLink = (
    <Link to="/admin/pages" className="rounded-lg px-2 py-1 text-xs text-white/60 hover:bg-white/6 hover:text-white">
      <span className="inline-block ltr:-scale-x-100">→</span> {tr("الصفحات", "Pages")}
    </Link>
  );
  const layersToggle = (
    <button type="button" onClick={() => setSheet((v) => !v)} aria-expanded={sheet} className="rounded-lg bg-white/6 px-2 py-1 text-xs md:hidden" data-testid="studio-layers-toggle">
      {tr("الطبقات", "Layers")}
    </button>
  );
  const addToggle = (
    <button
      type="button"
      onClick={() => {
        setLeftTab("add");
        if (window.matchMedia("(max-width: 767.98px)").matches) setSheet(true);
      }}
      aria-pressed={leftTab === "add"}
      className={`rounded-lg bg-accent-500 px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-400 ${onePanel ? "md:hidden" : ""}`}
      data-testid="studio-add-toggle"
    >
      + {tr("إضافة", "Add")}
    </button>
  );
  const blockBanner = pageQ.data?.kind === "block" ? (
    // A saved block: what it changes reaches every page that links it once it's published.
    <span className="flex items-center gap-2 rounded-md bg-amber-300/10 px-2 py-0.5 text-[11px] text-amber-100" data-testid="studio-block-banner">
      ⧉ {tr("عم تعدّل بلوك محفوظ: نشره بيغيّر كل صفحة مربوط فيها.", "Editing a saved block: publishing it changes every page that links it.")}
      {fromPage ? <a href={`/studio/${encodeURIComponent(fromPage)}`} className="text-accent-300 hover:underline">{tr("رجوع للصفحة", "Back to the page")}</a> : null}
    </span>
  ) : null;
  // The store's own design documents (its home, its header, its footer), and another template.
  const designDocs = (asRows = false) => (ownedDesign?.mode === "cms" ? (
    <nav className={asRows ? "space-y-1" : "flex flex-wrap gap-1"} aria-label={tr("أجزاء التصميم", "Design documents")}>
      {([["homeId", tr("الصفحة الرئيسية", "Home page")], ["headerId", tr("الهيدر", "Header")], ["footerId", tr("الفوتر", "Footer")]] as const).map(([key, label]) => ownedDesign[key] ? <Link key={key} to={`/studio/${ownedDesign[key]}`} aria-current={id === ownedDesign[key] ? "page" : undefined} className={`${asRows ? "block" : ""} rounded-lg px-2 py-1 text-xs ${id === ownedDesign[key] ? "bg-accent-500/20 text-accent-100" : "bg-white/5 text-white/60"}`}>{label}</Link> : null)}
      <Link to="/setup" className={`${asRows ? "block" : ""} rounded-lg bg-white/5 px-2 py-1 text-xs text-white/70`}>{tr("اختيار قالب آخر", "Choose another template")}</Link>
    </nav>
  ) : null);

  // The editor's layout, a press away: the one panel or the two columns, the calm bar or every button on top.
  const setPanelsStyle = (style: PanelsStyle) => { setBarMenu(null); setPanels(style); savePanels(style); };
  const layoutRow = (to: PanelsStyle | BarStyle) => (
    to === "one" || to === "two" ? (
      <button type="button" className={MENU_ROW} onClick={() => setPanelsStyle(to)} data-testid="studio-panels-style" data-to={to}>
        {to === "two"
          ? <MenuRowText icon="▥" name={say("لوحتين عالجنبين|Two panels at the sides|שני לוחות בצדדים")} hint={say("الإضافة والطبقات بجنب، والإعدادات بالجنب التاني، متل قبل|Adding and the layers on one side, the settings on the other, as before|ההוספה והשכבות בצד אחד, ההגדרות בצד השני, כמו קודם")} />
          : <MenuRowText icon="▯" name={say("لوحة وحدة وشريط أفعال|One panel and a rail of actions|לוח אחד וסרגל פעולות")} hint={say("إضافة، تعديل، الأقسام، شكل المتجر والصفحة: كل واحد بمحله، والصفحة بتاخد مساحة أكبر|Add, edit, sections, the store's look and the page: each in its place, and the page gets more room|הוספה, עריכה, מקטעים, מראה החנות והדף: כל אחד במקומו, והדף מקבל יותר מקום")} />}
      </button>
    ) : (
      <button type="button" className={MENU_ROW} onClick={() => setBar(to)} data-testid="studio-bar-style" data-to={to}>
        <MenuRowText icon="▤" name={say("كل الأزرار فوق|Every button on top|כל הכפתורים למעלה")} hint={say("الشريط متل ما كان: كل شي ظاهر مرة وحدة|The bar as it was: everything showing at once|הסרגל כפי שהיה: הכול מוצג בבת אחת")} />
      </button>
    )
  );
  /* «أساسي» or «كل الخيارات» (editorMode.ts, plan ر7): every layout choice at once, kept on the account. */
  const chooseMode = (m: EditorMode) => {
    setBarMenu(null);
    void chooseEditorMode(m);
    setMode(m);
    setBarStyle(barPref());
    setPanels(panelsPref());
    setAddStyle(addStylePref());
    setSections(sectionsPref());
    setCanvasToolsNow(canvasToolsPref());
    setDock(dockPref(panelsPref() === "one" ? "side" : "beside"));
    toast.success(m === "full"
      ? say("المحرر صار بكل خياراته: كل الأزرار فوق، لوحتين، القائمة الطويلة وكل الإعدادات.|The editor shows all its options: every button on top, two panels, the long list and every setting.|העורך מציג את כל האפשרויות: כל הכפתורים למעלה, שני לוחות, הרשימה הארוכה וכל ההגדרות.")
      : say("المحرر صار أساسي: القليل اللي بينكبس كل يوم قدّامك، والباقي باسمه ورا كبسة.|The editor is basic: the few things pressed every day in front, the rest under a name a press away.|העורך בסיסי: המעט שנלחץ כל יום מלפנים, והשאר בשמו מאחורי לחיצה."));
  };
  const modeRow = () => (
    <div className="space-y-1" role="group" aria-label={say("المحرر|The editor|העורך")} data-testid="studio-mode" data-mode={mode}>
      {([
        ["basic", "◔", say("أساسي|Basic|בסיסי"), say("القليل اللي بينكبس كل يوم قدّامك، والباقي باسمه ورا كبسة|The few things pressed every day in front, the rest under a name a press away|המעט שנלחץ כל יום מלפנים, והשאר בשמו מאחורי לחיצה")],
        ["full", "◉", say("كل الخيارات|All the options|כל האפשרויות"), say("كل شي ظاهر مرة وحدة: كل الأزرار فوق، لوحتين، القائمة الطويلة وكل الإعدادات|Everything showing at once: every button on top, two panels, the long list and every setting|הכול מוצג בבת אחת: כל הכפתורים למעלה, שני לוחות, הרשימה הארוכה וכל ההגדרות")],
      ] as const).map(([m, icon, name, hint]) => (
        <button key={m} type="button" aria-pressed={mode === m} className={`${MENU_ROW} ${mode === m ? "bg-accent-500/15 ring-1 ring-accent-400/40" : ""}`} onClick={() => (mode === m ? setBarMenu(null) : chooseMode(m))} data-testid={`studio-mode-${m}`}>
          <MenuRowText icon={icon} name={name} hint={hint} />
        </button>
      ))}
    </div>
  );
  /** The tools under the page: out, or behind «أكثر» each by its name. */
  const setCanvasTools = (v: CanvasTools) => { setBarMenu(null); setCanvasToolsNow(v); saveCanvasTools(v); };
  const toolsRow = () => (
    <button type="button" className={MENU_ROW} onClick={() => setCanvasTools(canvasTools === "out" ? "more" : "out")} data-testid="studio-tools-pref" data-to={canvasTools === "out" ? "more" : "out"}>
      {canvasTools === "out"
        ? <MenuRowText icon="⋯" name={say("أدوات تحت الصفحة ورا «أكثر»|The tools under the page behind «More»|הכלים מתחת לדף מאחורי «עוד»")} hint={say("كبسة وحدة تحت الصفحة بتفتحهم، كل واحد باسمه|One button under the page opens them, each by its name|כפתור אחד מתחת לדף פותח אותם, כל אחד בשמו")} />
        : <MenuRowText icon="▭" name={say("كل أدوات تحت الصفحة ظاهرين|Every tool under the page showing|כל הכלים מתחת לדף מוצגים")} hint={say("طريقة التحريك، السحب، الاختيار، الحركة والعرض، كلهم قدّامك|How things move, dragging, picking, motion and the view, all in front|אופן ההזזה, הגרירה, הבחירה, התנועה והתצוגה, הכול מלפנים")} />}
    </button>
  );
  /** The first-time card: seen once, put away; a tour of it started puts it away too. */
  const closeWelcome = () => { setWelcome(false); void markWelcomed(); };
  /** «بعدين»: on a phone its sheet goes too, the page back in sight (the computer's panel shows the Add panel). */
  const laterWelcome = () => { closeWelcome(); if (phone) setSheet(false); };
  // A tour on a phone starts from the page itself: its notes point at the bars, and at the sheet once it is opened.
  const startTour = (k: TaskKey) => { closeWelcome(); setBarMenu(null); if (phone) setSheet(false); setTour(k); };
  const openWelcome = () => { setBarMenu(null); setWelcome(true); if (phone) return openSheet("add"); setAct("add"); setPanelOpen(true); };
  /** A phone's tab: its sheet, or put away when it is the one open (the computer's rail, pressed). */
  const phoneTab = (v: SheetView) => {
    const on = sheet && sheetView === v;
    // «إضافة» pressed over the first-time card: the Add panel itself (the card seen).
    if (v === "add" && on && welcomeShown) return closeWelcome();
    if (on) return setSheet(false);
    // The page's own settings: the page itself picked, as the rail's «الصفحة» does.
    if (v === "page" && index) select(index.root, true);
    openSheet(v === "edit" && selected && selected === index?.root ? "page" : v);
  };
  const welcomeRow = () => (
    <button type="button" className={MENU_ROW} onClick={openWelcome} data-testid="studio-welcome-open">
      <MenuRowText icon="✦" name={say("شو بدك تعمل اليوم؟|What do you want to do today?|מה תרצו לעשות היום?")} hint={say("خمس جولات قصيرة: كلام وصور، قسم، ألوان وخطوط، ترتيب، نشر|Five short tours: words and pictures, a section, colours and fonts, the order, publishing|חמישה סיורים קצרים: מילים ותמונות, מקטע, צבעים וגופנים, סדר, פרסום")} />
    </button>
  );
  // The bar on the picked element (ر6): hidden from the bar itself, brought back from here.
  /** Where the bar comes back from once hidden, as the editor is drawn now. */
  const barBackFrom = onePanel ? whereOf(say("مساعدة|Help|עזרה"), say("شكل المحرر|The editor's layout|פריסת העורך")) : calm ? whereOf(say("الشريط فوق|The top bar|הסרגל העליון"), "⋯") : `${modKey()}+K`;
  /** Hidden or shown always, from the editor's layout (where it comes back from too). */
  const setElementBar = (on: boolean) => {
    setBarMenu(null);
    setElbarOn(on);
    saveElementBar(on);
  };
  /** ✕: away for the element picked, saying it is back for the next one and where it is hidden always. */
  const barAway = () => {
    setBarGone(selected);
    toast.success(say(`الشريط بيرجع لما تختار عنصر تاني. لتخبّيه دايماً: ${barBackFrom}|The bar is back for the next element you pick. To hide it always: ${barBackFrom}|הסרגל חוזר ברכיב הבא שתבחר. להסתרה תמיד: ${barBackFrom}`));
  };
  /** The bar on the element in the editor's layout: hidden or shown, a press (the help's «شكل المحرر», the bar's ⋯). */
  const elbarRow = () => (
    <button type="button" className={MENU_ROW} onClick={() => setElementBar(!elbarOn)} aria-pressed={elbarOn} data-testid="studio-elbar-pref" data-on={elbarOn ? "1" : "0"}>
      <MenuRowText
        icon="✎"
        name={elbarOn ? say("خبّي الشريط على العنصر المختار|Hide the bar on the picked element|הסתרת הסרגל על הרכיב שנבחר") : say("رجّع الشريط على العنصر المختار|Bring back the bar on the picked element|החזרת הסרגל על הרכיב שנבחר")}
        hint={say("فوق العنصر عالصفحة: اكتب، الصورة، اللون، فوق وتحت، كرّر، احذف|Over the element on the page: write, the picture, the colour, up and down, duplicate, delete|מעל הרכיב בדף: כתיבה, תמונה, צבע, למעלה ולמטה, שכפול, מחיקה")}
      />
    </button>
  );
  // The editor's one search (ر5): in the bar, as a box to press; as a row in a menu or the help.
  const cmdHint = say(`بحث واحد لكل إشي: فعل، إضافة، إعداد، عنصر أو صفحة (${modKey()}+K)|One search for everything: an action, something to add, a setting, a thing or a page (${modKey()}+K)|חיפוש אחד לכול: פעולה, הוספה, הגדרה, רכיב או דף (${modKey()}+K)`);
  const cmdButton = (asRow = false) => (asRow ? (
    <button type="button" className={MENU_ROW} onClick={() => { setBarMenu(null); setCmdOpen(true); }} data-testid="studio-cmd-open-row">
      <MenuRowText icon="🔎" name={say("شو بدك تعمل؟|What do you want to do?|מה תרצו לעשות?")} hint={cmdHint} />
    </button>
  ) : (
    <button type="button" onClick={() => { setBarMenu(null); setCmdOpen(true); }} title={cmdHint} aria-keyshortcuts="Control+K Meta+K" className="flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 text-[11px] text-white/55 hover:bg-white/8 hover:text-white" data-testid="studio-cmd-open">
      <span aria-hidden="true">🔎</span>
      <span>{say("شو بدك تعمل؟|What do you want to do?|מה תרצו לעשות?")}</span>
      <kbd className="hidden rounded-sm border border-white/10 px-1 text-[9px] leading-4 text-white/35 lg:inline" dir="ltr" data-testid="studio-cmd-keys">{modKey()} K</kbd>
    </button>
  ));
  /* The bar as it was: every control at once, in named groups. */
  const classicHeader = (
      <header className="flex flex-wrap items-center gap-2 border-b border-white/8 px-3 py-2" data-testid="studio-top" data-bar="classic">
        {pagesLink}
        <h1 className="me-2 truncate text-sm font-semibold">{pageQ.data?.name ?? "…"}</h1>
        {designDocs()}
        {layersToggle}
        {addToggle}
        <span className="rounded-md bg-accent-500/15 px-2 py-0.5 text-[11px] text-accent-200">{tr("المحرر الجديد", "New editor")}</span>
        {blockBanner}
        {/* The bar in named groups, the most used first: what's shown, how to edit, the steps back and forth, motion
            and the theme, then the draft and publishing at the end. A group's name shows on wide screens (and on
            the pointer resting on it on narrower ones). */}
        <div className="ms-auto flex flex-wrap items-center justify-end gap-1.5" data-testid="studio-bar">
          {cmdButton()}
          <BarGroup label={say("العرض|View|תצוגה")} id="view">
            {deviceGroup}
            {langGroup}
            {viewTools}
          </BarGroup>
          <BarGroup label={say("التعديل|Editing|עריכה")} id="edit">
            {modeGroup}
            <DragSettings prefs={dragPrefs} onChange={changeDragPrefs} />
            {deepButton}
            {pickButton}
            {shortcutsButton()}
          </BarGroup>
          <BarGroup label={say("الخطوات|Steps|צעדים")} id="steps">
            {undoButton}
            {redoButton}
            {historyControl}
          </BarGroup>
          <BarGroup label={say("الحركة والثيم|Motion and theme|תנועה ועיצוב")} id="motion">
            {liveButton}
            {pageMotionButton()}
            {themeButton()}
          </BarGroup>
          <div className="flex items-center gap-1 rounded-xl border border-accent-400/20 bg-accent-500/[0.06] p-0.5" role="group" aria-label={say("الحفظ والنشر|Saving and publishing|שמירה ופרסום")} data-testid="studio-draft">
            <span className={`rounded-md px-2 py-0.5 text-[11px] ${draft ? "bg-amber-500/15 text-amber-200" : "text-white/40"}`} data-testid="studio-draft-state">{draftWords}</span>
            {discardButton()}
            {publishButton}
            {storeLink()}
          </div>
          <button type="button" className="h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/6 hover:text-white" title={say("شريط واحد هادي: القليل اللي بينكبس دايماً، والباقي باسمه ورا كبسة|One calm bar: the few pressed all the time, the rest under a name a press away|סרגל אחד רגוע: המעט שנלחץ תמיד, והשאר בשמו מאחורי לחיצה")} onClick={() => setBar("calm")} data-testid="studio-bar-style" data-to="calm">{say("شريط هادي|Calm bar|סרגל רגוע")}</button>
          {mode === "full" ? <button type="button" className="h-7 rounded-lg px-2 text-[11px] text-accent-200/80 hover:bg-white/6 hover:text-white" title={say("المحرر الأساسي: القليل اللي بينكبس كل يوم قدّامك، والباقي باسمه ورا كبسة|The basic editor: the few things pressed every day in front, the rest under a name a press away|העורך הבסיסי: המעט שנלחץ כל יום מלפנים, והשאר בשמו מאחורי לחיצה")} onClick={() => chooseMode("basic")} data-testid="studio-mode-back">{say("أساسي|Basic|בסיסי")}</button> : null}
          {onePanel ? null : <button type="button" className="h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/6 hover:text-white" title={say("لوحة وحدة وشريط أفعال: الصفحة بتاخد مساحة أكبر|One panel and a rail of actions: the page gets more room|לוח אחד וסרגל פעולות: הדף מקבל יותר מקום")} onClick={() => setPanelsStyle("one")} data-testid="studio-panels-style" data-to="one">{say("لوحة وحدة|One panel|לוח אחד")}</button>}
        </div>
      </header>
  );

  /* Calm: one row of what is pressed all the time. The screen and the language, the draft's own matters, and the
     page's motion, the theme and the shortcuts each sit under a name; the tools that act on the preview stand on its
     edge (toolStrip, under the canvas). */
  const calmHeader = (
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-white/8 px-3 py-1.5" data-testid="studio-top" data-bar="calm">
        {pagesLink}
        <h1 className="max-w-[28vw] truncate text-sm font-semibold">{pageQ.data?.name ?? "…"}</h1>
        {ownedDesign?.mode === "cms" && !onePanel ? (
          <BarMenu id="docs" open={barMenu} onOpen={setBarMenu} align="start" label={tr("أجزاء التصميم", "Design documents")} toggle="▾" toggleClass="h-7 w-6 rounded-lg text-xs text-white/60 hover:bg-white/6">
            {designDocs(true)}
          </BarMenu>
        ) : null}
        {layersToggle}
        {addToggle}
        {blockBanner}
        <div className="ms-auto flex items-center gap-1.5" data-testid="studio-bar">
          <BarMenu
            id="device" open={barMenu} onOpen={setBarMenu} width="w-72"
            label={say("الشاشة ولغة الصفحة|The screen and the page's language|המסך ושפת הדף")}
            toggle={<><span aria-hidden="true">🖥</span><span data-testid="studio-device-now">{DEVICES[device].label()}</span>{langGroup ? <span className="text-white/45">· {LANG_NAME[shopLang]}</span> : null}<span aria-hidden="true">▾</span></>}
          >
            <MenuTitle>{tr("حجم الشاشة", "Screen size")}</MenuTitle>
            {deviceGroup}
            {langGroup ? <><MenuTitle>{tr("لغة الصفحة", "Page language")}</MenuTitle>{langGroup}</> : null}
          </BarMenu>
          <div className="flex items-center gap-0.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-0.5" role="group" aria-label={say("الخطوات|Steps|צעדים")} data-bar-group="steps">
            {undoButton}
            {redoButton}
            {historyControl}
          </div>
          {cmdButton()}
          <div className="flex items-center gap-1 rounded-xl border border-accent-400/20 bg-accent-500/[0.06] p-0.5" role="group" aria-label={say("الحفظ والنشر|Saving and publishing|שמירה ופרסום")} data-testid="studio-draft">
            <BarMenu
              id="state" open={barMenu} onOpen={setBarMenu} keep width="w-80"
              label={say("حالة الصفحة: المسودة والنشر|The page's state: its draft and publishing|מצב הדף: הטיוטה והפרסום")}
              toggleClass={`flex h-7 items-center gap-1 rounded-md px-2 text-[11px] ${draft ? "bg-amber-500/15 text-amber-200" : "text-white/55"} hover:bg-white/10`}
              toggle={<>{pubAttention ? <span className="text-amber-300" title={say("في إشي بدّه نظرة|Something needs a look|משהו דורש מבט")} data-testid="studio-state-attention">⚠</span> : null}<span data-testid="studio-draft-state">{draftWords}</span><span aria-hidden="true">▾</span></>}
            >
              {publication}
              {discardButton(true)}
              {storeLink(true)}
            </BarMenu>
            {publishButton}
          </div>
          {onePanel ? null : (
          <BarMenu id="more" open={barMenu} onOpen={setBarMenu} width="w-72" label={say("أكثر: حركة الصفحة، الثيم، الاختصارات|More: page motion, the theme, shortcuts|עוד: תנועת הדף, העיצוב, קיצורים")} toggle="⋯" toggleClass={`h-7 w-8 rounded-lg text-sm ${barMenu === "more" ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/6"}`}>
            {pageMotionButton(true)}
            {themeButton(true)}
            {shortcutsButton(true)}
            <div className="my-1 border-t border-white/8" />
            {modeRow()}
            <div className="my-1 border-t border-white/8" />
            {layoutRow("one")}
            {layoutRow("classic")}
            {elbarRow()}
            {toolsRow()}
          </BarMenu>
          )}
        </div>
      </header>
  );
  /* …and the tools that act on the preview, on its own edge: how things move, how a click picks, the page's motion
     played, the preview refreshed and sized. */
  const toolsTitle = (words: string) => <p className="px-1 pt-1 text-[10px] font-medium text-white/40">{words}</p>;
  // Outside «أكثر» while not as usual (moving anywhere, the small parts picked, the motion stopped): what is on shows.
  const flowOut = canvasMode === "flow", deepOut = !deepSelection, liveOut = motionLive;
  const toolStrip = calm ? (canvasTools === "more" ? (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-white/8 px-2 py-1" role="toolbar" aria-label={say("أدوات التحرير|Editing tools|כלי עריכה")} data-testid="studio-canvas-tools" data-tools="more">
      {flowOut ? modeGroup : null}
      {deepOut ? deepButton : null}
      {liveOut ? liveButton : null}
      <span className="ms-auto" />
      <BarMenu
        id="more-tools" open={barMenu} onOpen={setBarMenu} up width="w-72"
        label={say("أكثر: طريقة التحريك، السحب، الاختيار، الحركة، التحديث والتكبير|More: how things move, dragging, picking, motion, refreshing and zoom|עוד: אופן ההזזה, גרירה, בחירה, תנועה, רענון וזום")}
        toggle={<><span className="text-white/45" data-testid="studio-zoom-now">{Math.round(zoom * 100)}%</span><span>{say("أكثر|More|עוד")}</span><span aria-hidden="true">▴</span></>}
      >
        {flowOut ? null : <>{toolsTitle(say("طريقة التحريك|How things move|אופן ההזזה"))}{modeGroup}</>}
        {toolsTitle(say("السحب|Dragging|גרירה"))}
        <DragSettings prefs={dragPrefs} onChange={changeDragPrefs} up />
        {toolsTitle(say("الاختيار|Picking|בחירה"))}
        <div className="flex flex-wrap gap-1">{deepOut ? null : deepButton}{pickButton}</div>
        {toolsTitle(say("الصفحة والعرض|The page and the view|הדף והתצוגה"))}
        <div className="flex flex-wrap items-center gap-1">{liveOut ? null : liveButton}{viewTools}</div>
        <div className="my-1 border-t border-white/8" />
        {toolsRow()}
      </BarMenu>
    </div>
  ) : (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-white/8 px-2 py-1" role="toolbar" aria-label={say("أدوات التحرير|Editing tools|כלי עריכה")} data-testid="studio-canvas-tools" data-tools="out">
      {modeGroup}
      <DragSettings prefs={dragPrefs} onChange={changeDragPrefs} up />
      {deepButton}
      {pickButton}
      {liveButton}
      <span className="ms-auto" />
      {viewTools}
    </div>
  )) : null;

  /* ------------------------- «شو بدك تعمل؟» (CommandBar.tsx, commands.ts, plan ر5): the whole editor, found by name.
     Built while the search is open, from what this store and this page have; each says where it lives in the
     editor as it is now drawn (the calm bar or every button, one panel or two, a phone). */
  const atTop = (...steps: string[]) => whereOf(say("الشريط فوق|The top bar|הסרגל העליון"), ...steps);
  const atRail = (...steps: string[]) => whereOf(say("شريط الأفعال|The actions rail|סרגל הפעולות"), ...steps);
  const atMore = (...steps: string[]) => whereOf(say("⋯ فوق|⋯ at the top|⋯ למעלה"), ...steps);
  const atBottom = (...steps: string[]) => whereOf(say("تحت|At the bottom|למטה"), ...steps);
  const atSide = (...steps: string[]) => whereOf(say("اللوحة على الجنب|The side panel|הלוח בצד"), ...steps);
  const atUnder = (...steps: string[]) => whereOf(say("تحت الصفحة|Under the page|מתחת לדף"), ...steps);
  const atTools = whereOf(say("تعديل|Edit|עריכה"), say("أدوات العنصر|The element's tools|כלי הרכיב"));
  const W = {
    steps: say("الخطوات|Steps|צעדים"),
    page: say("الصفحة|The page|הדף"),
    view: say("العرض|View|תצוגה"),
    look: say("شكل المتجر|The store's look|מראה החנות"),
    add: say("إضافة|Add|הוספה"),
    help: say("مساعدة|Help|עזרה"),
    motionTheme: say("الحركة والثيم|Motion and theme|תנועה ועיצוב"),
  };
  const deskOrPhone = (desk: string, onPhone: string) => (phone ? onPhone : desk);
  const draftPlace = phone ? atMore(say("المسودة والمتجر|The draft and the store|הטיוטה והחנות")) : calm ? atTop(say("حالة الصفحة ▾|The page's state ▾|מצב הדף ▾")) : atTop(say("الحفظ والنشר|Saving and publishing|שמירה ופרסום"));
  /** Under the page: behind «أكثر» there in «أساسي» (the tools out, or what is on: outside it). */
  const underPlace = (out = false) => (canvasTools === "more" && !out ? atUnder(say("أكثر|More|עוד")) : atUnder());
  const viewPlace = phone ? atMore(W.view) : calm ? underPlace() : atTop(W.view);
  const lookPlace = (tab: string) => (phone ? atBottom(W.look, tab) : onePanel ? atRail(W.look, tab) : atSide(tab));
  const openLook = (tab: "theme" | "looks" | "styles") => {
    if (phone) openSheet("look", tab);
    else if (onePanel) { setLookTab(tab); setAct("look"); setPanelOpen(true); }
    else if (tab === "theme") setThemeOpen(true);
    else setLeftTab(tab);
  };
  const openPanel = (a: "add" | "sections" | "help") => {
    if (phone) return openSheet(a === "sections" ? "sections" : a === "add" ? "add" : "more");
    if (onePanel) { setAct(a); setPanelOpen(true); }
    else if (a === "add") setLeftTab("add");
    else if (a === "sections") setLeftTab("layers");
    else setKeysOpen(true);
  };
  /** The settings of what is picked, wherever the editor draws them now. */
  const settingsRoot = () => document.querySelector(phone ? '[data-testid="studio-sheet-body"]' : '[data-testid="studio-info"]');
  const openSettings = () => {
    if (phone) openSheet(selected && selected === index?.root ? "page" : "edit");
    else if (onePanel && !beside) { setAct(selected && selected === index?.root ? "page" : "edit"); setPanelOpen(true); }
    else if (beside) setInspOpen(true);
  };
  const goSetting = (f: FoundSetting) => {
    openSettings();
    if (f.group !== "top") {
      if (foldOn) setFold({ for: selected, open: f.group });
      else setInspGroup(f.group);
    }
    // The panel's own search steps aside, so the setting isn't hidden by an earlier one.
    setInspAsk((a) => ({ q: "", n: a.n + 1 }));
    showSetting(f, settingsRoot);
  };
  const settingCommands = (from?: Element): Command[] | null => {
    if (!selected || !index) return null;
    const root = from ?? settingsRoot();
    if (!root?.querySelector("[data-insp-list]")) return null;
    return settingsIn(root).map((f, i) => ({
      id: `setting:${f.group}:${i}:${f.name}`, kind: "setting" as const, icon: f.group === "top" ? "★" : GROUP_ICON[f.group],
      name: f.name, detail: f.value, where: settingWhere(f), words: f.text, weight: f.group === "top" ? 0.5 : 0,
      run: () => goSetting(f),
    }));
  };
  // No panel draws the settings now (another is open): the search draws them out of sight to read them.
  const drawSettings = selected && index ? () => <InspectorFold.Provider value={foldState}>{inspector()}</InspectorFold.Provider> : undefined;
  /* ---------------------------------------- the bar on the picked element (ElementBar.tsx, elementActs.ts: plan ر6) */
  // Its everyday actions over it on the page (one element picked; not while words are written, something is dragged
  // or added, or in focus mode, which has its own bar; nor once the owner hid it). A phone has them on its bar under
  // the page instead (plan ر8), whatever is picked but the page itself, while no words are written.
  const barPicked = Boolean(selected && index && selected !== index.root && !multi);
  const barShown = elbarOn && barGone !== selected && barPicked && !phone && !focus && !editing && !drop && !placing && !dragView && !marquee && !resize && !menu ? visiblePart(shapeOf(selected!)?.box ?? NO_BOX, frameBox) : null;
  const barDocked = phone && barPicked && !editing;
  const barSlot = selExtra?.kind === "slot" ? selExtra : null;
  /** The node its colours and link are read from and written to: the element, or the look of an old section's part. */
  const barNode = selFree && selFree.type !== "page" ? selFree : lookSel;
  /** A whole old section among the page's: moved and taken out as its own settings do (SectionActions). */
  const barOld = selSection && topAt >= 0;
  /** Its words' size as the page draws it now: its own on this screen, else what the shop measured. */
  const barSize = (() => {
    if (!selFree || !(barShown || barDocked)) return null;
    const own = shownLook(selFree, screenOf(selFree, screen), "size");
    if (typeof own === "number") return own;
    const read = ink?.nodeId === selFree.id ? ink.ink : null;
    return read && !("unknown" in read) && read.size > 0 ? Math.round(read.size) : null;
  })();
  const barList = (barShown || barDocked) && selected ? barActs({
    type: barNode?.type,
    writable: Boolean(selFree && WRITABLE.has(selFree.type)) || Boolean(partContentOf(selected)) || Boolean(barSlot && barSlot.edit !== "media" && barSlot.edit !== "list"),
    media: selFree?.type === "image" || selFree?.type === "video" ? (selFree.type as "image" | "video") : barSlot?.edit === "media" ? (barSlot.media === "video" ? "video" : "image") : null,
    own: Boolean(selFree),
    copy: Boolean(selFree && selFree.type !== "cell"),
    remove: Boolean(selFree && selFree.type !== "cell") || Boolean(barOld),
    canUp: Boolean(selNode?.parentId) && selPos > 0,
    canDown: Boolean(selNode?.parentId) && selPos >= 0 && selPos < selSiblings.length - 1,
    colours: barColours(barNode?.type),
    size: barSize,
  }).map((a) => (busy && ["picture", "video", "crop", "smaller", "bigger", "up", "down", "copy", "delete"].includes(a.act) ? { ...a, disabled: true } : a)) : [];
  /** «⋯»: its settings, wherever the editor draws them, their top marked for a moment. */
  const barSettings = () => {
    openSettings();
    window.setTimeout(() => {
      const root = settingsRoot();
      const at = root?.querySelector<HTMLElement>('[data-testid="studio-basics"]') ?? (root as HTMLElement | null);
      if (!at) return;
      at.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      at.setAttribute("data-insp-flash", "");
      window.setTimeout(() => at.removeAttribute("data-insp-flash"), 1800);
    }, 60);
  };
  const barRun = (act: BarAct) => {
    if (!selected) return;
    if (act === "write") startText(selected);
    else if (act === "picture" || act === "video") {
      const media = act === "picture" ? "image" : "video";
      const word = act === "picture" ? say("غيّر الصورة|Change the picture|החלפת התמונה") : say("غيّر الفيديو|Change the clip|החלפת הסרטון");
      const el = selFree, slot = barSlot;
      if (el) setAsked({ media, then: (url) => void change(word, [{ op: "setProps", nodeId: el.id, props: { ...(el.props ?? {}), src: url } }]) });
      else if (slot) setAsked({ media, then: (url) => void setField(slot.sectionId, parsePath(slot.path), url, main) });
    } else if (act === "crop" && selFree) {
      // The picture's own editor, as its «عدّل الصورة» tool and the basics' «قص وتعديل» open it.
      const t = elementTools(selFree, nodeOf(selNode?.parentId), "").find((x) => x.id === "image-edit");
      if (t) runTool(t);
    } else if ((act === "smaller" || act === "bigger") && selFree && barSize) {
      const to = nextSize(barSize, act === "bigger");
      if (to) void change(tr("حجم الخط", "Font size"), [styleOp(selFree, screenOf(selFree, screen), { size: to })]);
    } else if (act === "up" || act === "down") {
      if (barOld) void moveItem(selected, act === "up" ? -1 : 1);
      else nudge(selected, act === "up" ? -1 : 1);
    } else if (act === "copy") duplicateChosen();
    else if (act === "delete") setAsking(barOld ? { kind: "delete", nodeId: selected, name: label(selected) } : { kind: "delete", nodeId: selected, name: label(selected), tree: true });
    else if (act === "settings") barSettings();
  };
  const barBasics = (ids: readonly BasicId[], title: string) => {
    if (!barNode) return null;
    const onOps = selFree ? (l: string, ops: PagesAPI.PageDraftOp[]) => void change(l, ops) : lookChange;
    const card = (
      <BasicsCard
        key={`bar:${barNode.id}`} node={barNode} only={ids} title={title} testId="studio-elbar-basics" colours={templateColours}
        screen={screen} lang={shopLang} busy={busy} ids={makeIds} onOps={onOps}
      />
    );
    // A button's link: or one of the store's own pages.
    if (!ids.includes("href") || !selFree) return card;
    const props = (selFree.props ?? {}) as Record<string, unknown>;
    return (
      <div className="space-y-2">
        {card}
        <StorePages current={typeof props.href === "string" ? props.href : ""} busy={busy} onPick={(slug) => void change(tr("تعديل", "Edit"), [{ op: "setProps", nodeId: selFree.id, props: { ...props, href: slug } }])} />
      </div>
    );
  };
  const commandList = (): Command[] => {
    const mod = modKey();
    const out: Command[] = [];
    const push = (c: Omit<Command, "kind"> & { kind?: Command["kind"] }) => out.push({ kind: "do", ...c });
    /* The page: publishing, the steps, the draft. */
    push({ id: "do:publish", icon: "⇪", name: say("انشر الصفحة|Publish the page|פרסום הדף"), where: deskOrPhone(atTop(say("نشر|Publish|פרסום")), whereOf(say("فوق|At the top|למעלה"), say("نشر|Publish|פרסום"))), words: say("نشر المسودة|publish the draft|פרסום הטיוטה"), disabled: !canPublish || !draft || busy || labShown === "waiting", run: () => void askPublish() });
    push({ id: "do:undo", icon: "↶", keys: `${mod}+Z`, name: say("تراجع خطوة|Undo a step|ביטול צעד"), where: deskOrPhone(atTop(W.steps), whereOf(say("فوق|At the top|למעלה"), "↶")), disabled: !canUndo || busy, run: () => void undoLast() });
    push({ id: "do:redo", icon: "↷", keys: `${mod}+Y`, name: say("أعد الخطوة|Redo the step|חזרה על הצעד"), where: deskOrPhone(atTop(W.steps), whereOf(say("فوق|At the top|למעלה"), "↷")), disabled: !canRedo || busy, run: () => void redoLast() });
    push({ id: "do:history", icon: "☰", name: say("كل الخطوات (السجل)|Every step (the history)|כל הצעדים (היסטוריה)"), where: deskOrPhone(atTop(W.steps, "☰"), atMore(W.page)), disabled: (!canUndo && !canRedo) || busy, run: () => { if (phone) openSheet("more"); setHistoryOpen(true); } });
    if (draft) push({ id: "do:discard", icon: "↺", name: say("ارمِ المسودة (التغييرات من آخر نشر)|Discard the draft (the changes since the last publish)|מחיקת הטיוטה (השינויים מאז הפרסום)"), where: draftPlace, disabled: busy, run: () => setAsking({ kind: "discard" }) });
    if (storeHref) push({ id: "do:store", icon: "↗", name: say("افتح الصفحة بالمتجر|Open the page in the store|פתיחת הדף בחנות"), where: draftPlace, words: say("معاينة المنشور|the published page|הדף שפורסם"), run: () => { window.open(storeHref, "_blank", "noopener,noreferrer"); } });
    /* What the page is shown on, and in which language. */
    for (const k of Object.keys(DEVICES) as Device[]) push({ id: `do:device:${k}`, icon: "🖥", name: `${say("اعرضها على|Show it on|הצגה ב")} ${DEVICES[k].label()}`, where: phone ? atMore(say("حجم الشاشة|Screen size|גודל מסך")) : calm ? atTop(`🖥 ${say("الشاشة ▾|The screen ▾|המסך ▾")}`) : atTop(W.view), words: say("شاشة جهاز|screen device|מסך מכשיר"), disabled: device === k || busy, run: () => setDevice(k) });
    if (langs.enabled.length > 1) for (const l of langs.enabled) push({ id: `do:lang:${l}`, icon: "🌐", name: `${say("اعرض الصفحة بـ|Show the page in|הצגת הדף ב")}${LANG_NAME[l]}`, where: phone ? atMore(say("لغة الصفحة|Page language|שפת הדף")) : calm ? atTop(`🖥 ${say("الشاشة ▾|The screen ▾|המסך ▾")}`) : atTop(W.view), words: say("لغة|language|שפה"), disabled: shopLang === l || busy, run: () => setLang(l) });
    /* The store's look, the page's settings and motion, the sections, adding. */
    push({ id: "do:theme", icon: "🎨", name: say("ألوان المتجر وخطوطه (الثيم)|The store's colours and fonts (the theme)|הצבעים והגופנים של החנות (ערכת העיצוב)"), where: phone ? atBottom(W.look, say("الثيم|Theme|ערכה")) : onePanel ? atRail(W.look, say("الثيم|Theme|ערכה")) : calm ? atTop("⋯") : atTop(W.motionTheme), run: () => openLook("theme") });
    push({ id: "do:looks", icon: "◐", name: say("أشكال جاهزة للّي مختار|Ready looks for what is picked|מראות מוכנים למה שנבחר"), where: lookPlace(say("الأشكال|Looks|מראות")), run: () => openLook("looks") });
    push({ id: "do:styles", icon: "Aa", name: say("ستايلات الكلام والأزرار، والمتغيّرات|Text and button styles, and the variables|סגנונות טקסט וכפתורים, והמשתנים"), where: lookPlace(say("الستايلات|Styles|סגנונות")), run: () => openLook("styles") });
    if (index) push({ id: "do:page", icon: "⚙", name: say("إعدادات الصفحة|The page's settings|הגדרות הדף"), where: phone ? atBottom(W.page) : onePanel ? atRail(W.page) : atSide(say("الطبقات|Layers|שכבות"), W.page), run: () => { select(index.root, true); if (phone) openSheet("page"); else if (onePanel) { setAct("page"); setPanelOpen(true); } } });
    push({ id: "do:pageMotion", icon: "➜", name: tr("حركة الصفحة", "Page motion"), where: phone ? atBottom(W.page) : onePanel ? atRail(W.page) : calm ? atTop("⋯") : atTop(W.motionTheme), words: say("سكرول ناعم، دخول الأقسام|smooth scrolling, sections coming in|גלילה חלקה, כניסת מקטעים"), disabled: !index, run: () => { openPageMotion(); if (phone) openSheet("page"); } });
    push({ id: "do:sections", icon: "☰", name: say("أقسام الصفحة وترتيبها (الطبقات)|The page's sections and their order (the layers)|מקטעי הדף וסדרם (שכבות)"), where: phone ? atBottom(say("الأقسام|Sections|מקטעים")) : onePanel ? atRail(say("الأقسام|Sections|מקטעים")) : atSide(say("الطبقات|Layers|שכבות")), words: say("ترتيب إخفاء قفل|order hide lock|סדר הסתרה נעילה"), run: () => openPanel("sections") });
    push({ id: "do:addPanel", icon: "+", name: say("لوحة الإضافة: كل اللي بينضاف|The Add panel: all there is to add|לוח ההוספה: כל מה שאפשר להוסיף"), where: phone ? atBottom(W.add) : onePanel ? atRail(W.add) : atTop(`+ ${W.add}`), run: () => openPanel("add") });
    push({ id: "do:templates", icon: "▥", name: say("قوالب كاملة (معرض القوالب)|Whole templates (the gallery)|תבניות שלמות (הגלריה)"), where: whereOf(W.add, say("قوالب كاملة|Whole templates|תבניות שלמות")), disabled: !index || busy, run: () => setTemplatesOpen(true) });
    push({ id: "do:library", icon: "◈", name: say("مكتبة الثيمات|The theme library|ספריית העיצובים"), where: whereOf(W.add, say("مكتبة الثيمات|Theme library|ספריית העיצובים")), words: say("مواقع كاملة وأقسام|whole websites and sections|אתרים שלמים ומקטעים"), disabled: busy, run: () => setLibraryOpen(true) });
    push({ id: "do:dynamic", icon: "◑", name: say("ثيم ديناميكي (بيغيّر شكله بكبسة)|A dynamic theme (its whole look changes in a press)|ערכה דינמית (כל המראה מתחלף בלחיצה)"), where: whereOf(W.add, say("مكتبة الثيمات|Theme library|ספריית העיצובים")), disabled: busy, run: () => setDynamicOpen(true) });
    /* The view and how the canvas is worked. */
    push({ id: "do:live", icon: motionLive ? "❚❚" : "▶", name: motionLive ? say("وقّف الحركة بالصفحة|Stop the motion on the page|עצירת התנועה בדף") : say("شغّل كل الحركة بالصفحة|Play all the motion on the page|הפעלת כל התנועה בדף"), where: phone ? atMore(W.page) : calm ? underPlace(motionLive) : atTop(W.motionTheme), run: toggleLive });
    push({ id: "do:fit", icon: "⤢", keys: `${mod}+0`, name: say("الصفحة كلها بالشاشة|The whole page on screen|כל הדף במסך"), where: viewPlace, words: say("ملاءمة|fit|התאמה"), run: fit });
    push({ id: "do:zoomIn", icon: "+", keys: `${mod}++`, name: say("كبّر المعاينة|Zoom the preview in|הגדלת התצוגה"), where: viewPlace, run: () => zoomBy(1.25) });
    push({ id: "do:zoomOut", icon: "−", keys: `${mod}+−`, name: say("صغّر المعاينة|Zoom the preview out|הקטנת התצוגה"), where: viewPlace, run: () => zoomBy(1 / 1.25) });
    push({ id: "do:refresh", icon: "↻", name: say("حدّث المعاينة|Refresh the preview|רענון התצוגה"), where: viewPlace, disabled: busy || !layout, run: () => void reload() });
    for (const [mode, name] of [["free", say("حرّك وين ما بدك (تحريك حر)|Move anywhere (free move)|הזזה לכל מקום (הזזה חופשית)")], ["flow", say("العناصر ورا بعض (ترتيب)|Things one after another (flow)|רכיבים אחד אחרי השני (סידור)")]] as const) push({ id: `do:mode:${mode}`, icon: mode === "free" ? "✥" : "☷", name, where: phone ? atMore(tr("طريقة التحريك", "Positioning mode")) : calm ? underPlace(canvasMode === "flow") : atTop(say("التعديل|Editing|עריכה")), disabled: canvasMode === mode || busy, run: () => { cancelDrag(); setCanvasMode(mode); saveCanvasMode(mode); } });
    push({ id: "do:deep", icon: "◎", name: deepSelection ? say("الكبسة بتختار العنصر كله، مش أجزاءه الصغيرة|A click picks the whole thing, not its small parts|לחיצה בוחרת את הכול, לא את החלקים הקטנים") : say("الكبسة بتختار الأجزاء الصغيرة|A click picks the small parts|לחיצה בוחרת את החלקים הקטנים"), where: phone ? atMore(W.page) : calm ? underPlace(!deepSelection) : atTop(say("التعديل|Editing|עריכה")), words: say("اختيار الأجزاء الصغيرة تحديد داخلي|pick small parts deep selection|בחירת חלקים קטנים בחירה עמוקה"), run: toggleDeep });
    push({ id: "do:shortcuts", icon: "⌨", keys: "?", name: say("اختصارات المحرر|Editor shortcuts|קיצורי העורך"), where: onePanel ? atRail(W.help) : calm ? atTop("⋯") : atTop(say("التعديل|Editing|עריכה")), run: () => setKeysOpen(true) });
    if (onePanel) push({ id: "do:help", icon: "؟", name: say("وين بلاقي كل إشي|Where everything is|איפה כל דבר"), where: atRail(W.help), run: () => openPanel("help") });
    if (phone) {
      // A phone's help is behind ⋯ at the top (plan ر8): the first-time card, and the editor «أساسي» or full.
      push({ id: "do:welcome", icon: "✦", name: say("شو بدك تعمل اليوم؟ جولات قصيرة|What do you want to do today? Short tours|מה תרצו לעשות היום? סיורים קצרים"), where: atMore(), words: say("جولة بداية مساعدة شرح|tour start help guide|סיור התחלה עזרה הדרכה"), run: openWelcome });
      push({ id: "do:editorMode", icon: mode === "full" ? "◔" : "◉", name: mode === "full" ? say("المحرر الأساسي|The basic editor|העורך הבסיסי") : say("المحرر بكل خياراته|The editor with all its options|העורך עם כל האפשרויות"), where: atMore(say("شكل المحرر|The editor's layout|פריסת העורך")), words: say("شكل المحرر أساسي بسيط كل الخيارات كامل|the editor's layout basic simple all options full|פריסת העורך בסיסי פשוט כל האפשרויות מלא"), run: () => chooseMode(mode === "full" ? "basic" : "full") });
    }
    if (!phone) {
      const layoutAt = onePanel ? atRail(W.help, say("شكل المحرر|The editor's layout|פריסת העורך")) : calm ? atTop("⋯") : atTop();
      push({ id: "do:panels", icon: onePanel ? "▥" : "▯", name: onePanel ? say("لوحتين عالجنبين|Two panels at the sides|שני לוחות בצדדים") : say("لوحة وحدة وشريط أفعال|One panel and a rail of actions|לוח אחד וסרגל פעולות"), where: layoutAt, words: say("شكل المحرر|the editor's layout|פריסת העורך"), run: () => setPanelsStyle(onePanel ? "two" : "one") });
      push({ id: "do:bar", icon: "▤", name: calm ? say("كل الأزرار فوق|Every button on top|כל הכפתורים למעלה") : say("شريط هادي|Calm bar|סרגל רגוע"), where: layoutAt, words: say("شكل المحرر|the editor's layout|פריסת העורך"), run: () => setBar(calm ? "classic" : "calm") });
      push({ id: "do:editorMode", icon: mode === "full" ? "◔" : "◉", name: mode === "full" ? say("المحرر الأساسي|The basic editor|העורך הבסיסי") : say("المحرر بكل خياراته|The editor with all its options|העורך עם כל האפשרויות"), where: mode === "full" && !onePanel && !calm ? atTop(say("أساسي|Basic|בסיסי")) : layoutAt, words: say("شكل المحرر أساسي بسيط كل الخيارات كامل|the editor's layout basic simple all options full|פריסת העורך בסיסי פשוט כל האפשרויות מלא"), run: () => chooseMode(mode === "full" ? "basic" : "full") });
      if (calm) push({ id: "do:canvasTools", icon: "⋯", name: canvasTools === "out" ? say("أدوات تحت الصفحة ورا «أكثر»|The tools under the page behind «More»|הכלים מתחת לדף מאחורי «עוד»") : say("كل أدوات تحت الصفحة ظاهرين|Every tool under the page showing|כל הכלים מתחת לדף מוצגים"), where: layoutAt, words: say("شكل المحرر أدوات|the editor's layout tools|פריסת העורך כלים"), run: () => setCanvasTools(canvasTools === "out" ? "more" : "out") });
      if (onePanel) push({ id: "do:welcome", icon: "✦", name: say("شو بدك تعمل اليوم؟ جولات قصيرة|What do you want to do today? Short tours|מה תרצו לעשות היום? סיורים קצרים"), where: atRail(W.help), words: say("جولة بداية مساعدة شرح|tour start help guide|סיור התחלה עזרה הדרכה"), run: openWelcome });
      push({ id: "do:elbar", icon: "✎", name: elbarOn ? say("خبّي الشريط على العنصر المختار|Hide the bar on the picked element|הסתרת הסרגל על הרכיב שנבחר") : say("رجّع الشريط على العنصر المختار|Bring back the bar on the picked element|החזרת הסרגל על הרכיב שנבחר"), where: onePanel || calm ? layoutAt : say("الصفحة: فوق العنصر المختار|The page: over the picked element|הדף: מעל הרכיב שנבחר"), words: say("شكل المحرر شريط العنصر|the editor's layout element bar|פריסת העורך סרגל רכיב"), run: () => setElementBar(!elbarOn) });
    }
    /* The store's own design documents, and its pages. */
    if (ownedDesign?.mode === "cms") {
      for (const [key, name] of [["homeId", tr("الصفحة الرئيسية", "Home page")], ["headerId", tr("الهيدر", "Header")], ["footerId", tr("الفوتر", "Footer")]] as const) {
        const doc = ownedDesign[key];
        if (doc && doc !== id) push({ id: `do:doc:${key}`, icon: "↗", name: `${say("افتح|Open|פתיחת")} ${name}`, where: phone ? atMore(tr("أجزاء التصميم", "Design documents")) : atTop(tr("أجزاء التصميم", "Design documents")), run: () => navigate(`/studio/${doc}`) });
      }
      push({ id: "do:template", icon: "▦", name: tr("اختيار قالب آخر", "Choose another template"), where: phone ? atMore(tr("أجزاء التصميم", "Design documents")) : atTop(tr("أجزاء التصميم", "Design documents")), run: () => navigate("/setup") });
    }
    push({ id: "do:pages", icon: "→", name: say("كل صفحات المتجر|All the store's pages|כל דפי החנות"), where: phone ? whereOf(say("فوق|At the top|למעלה"), "→") : atTop(`→ ${tr("الصفحات", "Pages")}`), run: () => navigate("/admin/pages") });
    /* What is picked: its own moves, and its tools. */
    if (selected && index && selFree && selFree.type !== "page" && !multi) {
      const name = label(selected);
      if (WRITABLE.has(selFree.type) || partContentOf(selected)) push({ id: "do:el:write", icon: "✎", keys: "Enter", name: `${say("اكتب بـ|Write in|כתיבה ב")}«${name}»`, where: say("الصفحة: كبستين عليه|On the page: a double click on it|בדף: לחיצה כפולה עליו"), run: () => startText(selected) });
      push({ id: "do:el:copy", icon: "⧉", keys: `${mod}+D`, name: `${say("كرّر|Duplicate|שכפול")} «${name}»`, where: atTools, disabled: busy || !loose.length, run: duplicateChosen });
      push({ id: "do:el:up", icon: "↑", name: `${say("طلّع لفوق|Move up|הזזה למעלה")} «${name}»`, where: atTools, disabled: busy || selPos <= 0, run: () => nudge(selected, -1) });
      push({ id: "do:el:down", icon: "↓", name: `${say("نزّل لتحت|Move down|הזזה למטה")} «${name}»`, where: atTools, disabled: busy || selPos < 0 || selPos >= selSiblings.length - 1, run: () => nudge(selected, 1) });
      push({ id: "do:el:delete", icon: "🗑", keys: "Delete", name: `${say("احذف|Delete|מחיקת")} «${name}»`, where: atTools, disabled: busy || !loose.length, run: () => setAsking({ kind: "delete", nodeId: selected, name, tree: true }) });
      if (shapeOf(selected) && focus?.id !== selected) push({ id: "do:el:focus", icon: "⤢", keys: "F", name: `${say("افتح لحاله|Open on its own|פתיחה לבד")} «${name}»`, where: atTools, run: () => { openFocus(selected); } });
      const holder = parentOf(selected);
      if (holder) push({ id: "do:el:parent", icon: "⇡", keys: "Esc", name: `${say("اختار اللي حواليه|Pick what holds it|בחירת מה שמכיל אותו")}: ${label(holder)}`, where: say("الصفحة|The page|הדף"), run: () => select(holder, true) });
      if (!focus) for (const t of elementTools(selFree, nodeOf(selNode?.parentId), selNode?.parentId && selNode.parentId !== index.root ? label(selNode.parentId) : "")) push({ id: `do:tool:${t.id}`, icon: t.icon, name: t.label, where: atTools, words: t.hint, disabled: busy && (t.go.kind === "worldOn" || t.go.kind === "sceneFromVideo"), run: () => runTool(t) });
    }
    /* Everything the Add panel offers, added where it would be now (its door said as the panel shows it). */
    if (index) {
      for (const { kind, name, mark, group, groupKey } of addCatalog()) {
        const { door, part } = doorOf(kind, groupKey);
        out.push({
          id: `add:${kind}`, kind: "add", icon: mark, name: `${say("ضيف|Add|הוספת")} ${name}`,
          where: addDoors ? whereOf(W.add, say(door.name), part && door.parts.length > 1 ? say(part.name) : "") : whereOf(W.add, group),
          words: `${kind} ${group}`, disabled: busy || !canAdd(kind, addWhereNow),
          run: () => { noteAdd(kind); addKind(kind); },
        });
      }
      // …and the theme library's pieces, as the Add panel's search finds them (its own words, kind, mood and tags).
      for (const it of LIB_ITEMS) {
        const kind = `lib:${it.id}` as const;
        out.push({
          id: `add:${kind}`, kind: "add", icon: it.kind === "site" ? "◈" : "❖", name: `${say("ضيف|Add|הוספת")} ${libName(it)}`,
          where: whereOf(W.add, say("مكتبة الثيمات|Theme library|ספריית העיצובים"), say(LIB_KIND_NAME[it.kind] ?? it.kind)),
          // (After the Add panel's own things when both answer.)
          words: [it.kind, it.cat ?? "", it.blurb ?? "", ...(it.tags ?? [])].join(" "), weight: -1, disabled: busy || !canAdd(kind, addWhereNow),
          run: () => { noteAdd(kind); addKind(kind); },
        });
      }
      /* What is on the page, by its name, its words and its kind. */
      let things = 0;
      for (const [nid, n] of index.nodes) {
        if (nid === index.root) continue;
        if (++things > 600) break;
        const steps: string[] = [];
        for (let up: string | null = n.parentId; up && up !== index.root && steps.length < 4; up = index.nodes.get(up)?.parentId ?? null) steps.unshift(crumb(up));
        out.push({ id: `el:${nid}`, kind: "element", icon: nid === selected ? "●" : "◻", name: label(nid) || typeLabel(n.node.type), where: whereOf(say("الصفحة|The page|הדף"), ...steps), words: n.node.type, run: () => { select(nid, true); if (phone) setSheet(false); } });
      }
      // …and what is inside the old sections, the scenes and the theme library's pieces: their fields, parts and the
      // words they show (as the page measured them).
      let inner = 0;
      for (const [sid, x] of extras) {
        if (++inner > 400) break;
        const steps = pathTo(index, sid, up).slice(1, -1).slice(-4).map(crumb);
        const said = x.kind === "detail" ? (x.words ?? []).map((w) => w.shown).join(" ") : x.kind === "auto" ? x.label ?? "" : "";
        out.push({ id: `el:${sid}`, kind: "element", icon: sid === selected ? "●" : "◇", name: label(sid) || crumb(sid), where: whereOf(say("الصفحة|The page|הדף"), ...steps), words: `${x.kind} ${said}`, run: () => { select(sid, true); if (phone) setSheet(false); } });
      }
    }
    /* The store's other pages (its saved blocks and components have their own place). */
    for (const pg of pagesQ.data ?? []) {
      if (pg.id === id || pg.kind === "block" || pg.kind === "component") continue;
      out.push({ id: `page:${pg.id}`, kind: "page", icon: "📄", name: pg.name || pg.slug, where: pg.slug, words: pg.kind ?? "", run: () => navigate(`/admin/pages/${encodeURIComponent(pg.id)}`) });
    }
    return out;
  };

  /* ------------------------------------ the one panel (ActRail.tsx): what the owner asked to do, and nothing else */
  // The settings are in the panel (docked) unless the owner keeps them floating beside the element.
  const docked = onePanel && !beside;
  const goAct = (a: Act) => {
    // «إضافة» pressed over the first-time card: the Add panel itself (the card seen).
    if (a === "add" && act === "add" && panelOpen && welcomeShown) return closeWelcome();
    // The action that is open, pressed again: the panel folds away and the page takes the room.
    if (a === act && panelOpen) return setPanelOpen(false);
    setPanelOpen(true);
    if (a === "page" && index) select(index.root, true);
    setAct(a);
  };
  const lookTabs = (
    <div className="mb-2 flex gap-1 rounded-xl bg-white/4 p-1" role="tablist" aria-label={say("شكل المتجر|The store's look|מראה החנות")}>
      {([["theme", tr("الثيم", "Theme")], ["looks", tr("الأشكال", "Looks")], ["styles", tr("الستايلات", "Styles")]] as const).map(([t, name]) => (
        <button key={t} type="button" role="tab" aria-selected={lookTab === t} onClick={() => setLookTab(t)} className={`flex-1 rounded-lg px-1.5 py-1.5 text-xs ${lookTab === t ? "bg-accent-500/30 text-white" : "text-white/60 hover:bg-white/6"}`} data-testid="studio-look-tab" data-tab={t}>
          {name}
        </button>
      ))}
    </div>
  );
  const sidePanel = onePanel ? (
    <>
      <ActRail act={act} open={panelOpen} onAct={goAct} />
      {panelOpen ? (
        <aside className="hidden w-64 shrink-0 flex-col border-e border-white/8 md:flex" aria-label={say("لوحة المحرر|The editor's panel|לוח העורך")} data-testid="studio-panel" data-act={act}>
          <ActHead act={act} title={act === "add" && welcomeShown ? say("شو بدك تعمل اليوم؟|What do you want to do today?|מה תרצו לעשות היום?") : undefined} back={(act === "edit" || act === "page") && actBefore !== act ? actBefore : null} onBack={() => setAct(actBefore)} onFold={() => setPanelOpen(false)} />
          {focus && index && nodeOf(focus.id) ? <div className="max-h-56 shrink-0 overflow-y-auto border-b border-white/8 p-2" data-testid="studio-panel-focus">{focusSide()}</div> : null}
          {act === "edit" || act === "page" ? (
            docked ? (
              <div className="min-h-0 flex-1 overflow-y-auto p-3 text-sm" aria-label={tr("العنصر المحدد", "Selected element")} data-testid="studio-info" data-dock="side">
                <InspectorJump
                  watch={`${selected ?? ""}:${focus?.id ?? ""}`}
                  sections={sections} fold={foldOn} active={foldOn ? foldOpen : inspGroup} onActive={setInspGroup} onGroups={setInspGroups}
                  onSections={(on) => { setSections(on); saveSections(on); }}
                  dock={dock} onDock={wide ? (d) => { setDock(d); saveDock(d); } : undefined}
                  ask={inspAsk}
                />
                {act === "page" && ownedDesign?.mode === "cms" ? <div className="mb-3">{designDocs(true)}</div> : null}
                <InspectorFold.Provider value={foldState}>{inspector()}</InspectorFold.Provider>
              </div>
            ) : (
              // The settings float beside what is picked (the owner's choice): said here, with the way back.
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 text-xs leading-5 text-white/60" data-testid="studio-panel-floating">
                <p>{say("الإعدادات بتطلع جنب العنصر اللي بينختار من الصفحة.|The settings open beside whatever is picked on the page.|ההגדרות נפתחות ליד מה שנבחר בדף.")}</p>
                <button type="button" className="w-full rounded-lg bg-accent-500/20 px-2 py-1.5 text-xs text-accent-100 hover:bg-accent-500/30" onClick={() => { setDock("side"); saveDock("side"); }} data-testid="studio-panel-dock">
                  {say("خلّيها هون باللوحة|Keep them here in the panel|להשאיר אותן כאן בלוח")}
                </button>
              </div>
            )
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto p-2" data-testid="studio-panel-body">
              {act === "add" ? (
                welcomeShown ? <WelcomeCard onTask={startTour} onClose={closeWelcome} /> : index ? addPanel() : null
              ) : act === "sections" ? (
                <>
                  {index ? layersList((sid, add) => {
                    if (add && isFree(nodeOf(sid)?.type)) return toggleChosen(sid);
                    select(sid, true);
                    // A row picked (the one picked already, too): its settings.
                    if (docked) { setAct(sid === index.root ? "page" : "edit"); setPanelOpen(true); }
                  }) : null}
                  <p className="px-2 pt-2 text-[10px] leading-4 text-white/30">{tr("اسحب سطر لتغيير الترتيب، أو لجوّا خلية.", "Drag a row to change the order, or into a cell.")}</p>
                </>
              ) : act === "look" ? (
                <>
                  {lookTabs}
                  {lookTab === "theme" ? themePanel() : lookTab === "looks" ? looksPanel() : (
                    <>
                      <VariablesPanel api={dt} canPublish={canPublish} />
                      <div className="my-3 border-t border-white/8" />
                      <SiteStylesList ss={ss} selected={siteSel} canPublish={canPublish} onPick={setSiteSel} />
                      {siteOpen ? <div className="mt-3 border-t border-white/8 pt-3 text-sm" data-testid="studio-panel-site-style">{siteInspector()}</div> : null}
                    </>
                  )}
                </>
              ) : (
                <div className="space-y-3 text-sm" data-testid="studio-help">
                  <div className="space-y-0.5 rounded-xl border border-accent-400/25 bg-accent-500/[0.06] p-1">{cmdButton(true)}{welcomeRow()}</div>
                  {/* The editor's layout before the guide (it is long): «أساسي» or «كل الخيارات» seen as the help opens. */}
                  <div className="space-y-1 rounded-xl border border-white/8 p-2">
                    <MenuTitle>{say("شكل المحرر|The editor's layout|פריסת העורך")}</MenuTitle>
                    {modeRow()}
                    <div className="my-1 border-t border-white/8" />
                    {layoutRow("two")}
                    {calm ? layoutRow("classic") : null}
                    {elbarRow()}
                    {calm ? toolsRow() : null}
                  </div>
                  <ToolsGuide />
                  {calm ? shortcutsButton(true) : null}
                </div>
              )}
            </div>
          )}
        </aside>
      ) : null}
    </>
  ) : null;

  return (
    <StoreKitContext.Provider value={storeKit}><TokensContext.Provider value={dt.tokens}>
    <Shell busy={busy}>
      {phone ? phoneHead() : calm ? calmHeader : classicHeader}

      {calm ? null : publication}
      {commerceIssues.length ? <div role="alert" className="shrink-0 border-b border-amber-300/20 bg-amber-300/10 px-3 py-2 text-xs text-amber-100" data-testid="studio-commerce-issues">
        <p>{tr("الصفحة بتحتاج العناصر الأساسية ظاهرة على كل أحجام الشاشات، ومرة واحدة لكل عنصر.", "Required commerce objects must be visible at every screen size, once each.")}</p>
        <ul>{commerceIssues.map((issue, index) => <li key={index}>{typeLabel(issue.nodeType)}: {issue.code === "DUPLICATE_COMMERCE_OBJECT" ? tr("مكرر؛ احذف النسخة الإضافية", "Duplicated; remove the extra copy") : tr("أضفه أو أظهره من قائمة الإضافة وإعدادات الظهور", "Add it from Add, or make it visible in display settings")}</li>)}</ul>
        <button type="button" className="mt-1 underline" onClick={() => setCommerceIssues([])}>{tr("إخفاء التنبيه", "Dismiss notice")}</button>
      </div> : null}

      {treeQ.data && treeQ.data.format !== 2 ? (
        <p className="border-b border-amber-400/20 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200" data-testid="studio-sections-note">
          {tr("الصفحة بالمتجر لسا بتنعرض من الأقسام. هون بتبيّن متل ما رح تطلع بعد التحويل.", "The store still shows this page from its sections. Here it shows as it will after converting.")}
        </p>
      ) : null}

      <div className="flex min-h-0 flex-1">
        {phone ? null : onePanel ? sidePanel : (
        <aside className="hidden w-64 shrink-0 overflow-y-auto border-e border-white/8 p-2 md:block" aria-label={leftTab === "add" ? tr("إضافة", "Add") : leftTab === "styles" ? tr("الستايلات", "Styles") : leftTab === "looks" ? tr("الأشكال", "Looks") : tr("الطبقات", "Layers")}>
          {focus && index && nodeOf(focus.id) ? (
            focusSide()
          ) : (
          <>
          {leftTabs}
          {leftTab === "add" ? (
            index ? addPanel() : null
          ) : leftTab === "styles" ? (
            <>
              <VariablesPanel api={dt} canPublish={canPublish} />
              <div className="my-3 border-t border-white/8" />
              <SiteStylesList ss={ss} selected={siteSel} canPublish={canPublish} onPick={setSiteSel} />
            </>
          ) : leftTab === "looks" ? (
            looksPanel()
          ) : (
            <>
              {index ? layersList((sid, add) => (add && isFree(nodeOf(sid)?.type) ? toggleChosen(sid) : select(sid, true))) : null}
              <p className="px-2 pt-2 text-[10px] leading-4 text-white/30">{tr("اسحب سطر لتغيير الترتيب، أو لجوّا خلية.", "Drag a row to change the order, or into a cell.")}</p>
            </>
          )}
          </>
          )}
        </aside>
        )}

        {/* The preview, and under it the tools that act on it (the calm bar's: calmBar.tsx). */}
        <div className="flex min-w-0 flex-1 flex-col">
        <main
          ref={canvasRef}
          tabIndex={-1}
          className="relative outline-hidden min-h-0 min-w-0 flex-1 touch-none select-none overflow-hidden bg-[radial-gradient(circle,rgba(255,255,255,0.06)_1px,transparent_1px)] bg-size-[16px_16px]"
          style={{ cursor: panMode ? "grab" : "default" }}
          data-testid="studio-canvas" data-zoom={Math.round(zoom * 100)}
        >
          <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, width: dev.w, height: dev.h }}>
            {src ? (
              <iframe ref={frameRef} key={`${src}#${frameKey}`} title={tr("الصفحة كما يراها الزبون", "The page as the customer sees it")} src={src} width={dev.w} height={dev.h} className="block bg-white shadow-2xl" style={{ border: 0 }} data-testid="studio-frame" />
            ) : null}
          </div>
          <div
            className={`absolute inset-0 ${editing ? "pointer-events-none" : ""}`}
            onDoubleClick={(e) => {
              const p = local(e);
              const at = inFrame(p) ? pickAt(grid.near(p), p) : null;
              if (at) {
                select(at.id);
                // A theme library piece (or a part inside one, which is how a click inside it is picked): the words under
                // the pointer are written over in place (StudioBridge "editLibWord").
                const extra = extras.get(at.id);
                const owner = extra && "owner" in extra ? extra.owner : undefined;
                const libId = [at.id, owner?.startsWith("n:") ? owner.slice(2) : null].find((x) => x && index?.nodes.get(x)?.node.type === "lib");
                if (libId) {
                  setEditing({ nodeId: libId });
                  send({ type: "editLibWord", nodeId: libId, x: (p.x - pan.x) / zoom, y: (p.y - pan.y) / zoom });
                  return;
                }
                // Words are written in place; anything else opens on its own (focus mode): the element itself, else
                // the nearest one around it with an editor of its own, else whatever was clicked (zoomed to).
                if (!startText(at.id) && index) {
                  const own = [...pathTo(index, at.id, up)].reverse().find((x) => { const n = index.nodes.get(x)?.node; return Boolean(n && isFree(n.type)); });
                  if (!openFocus(own ?? null)) openFocus(at.id);
                }
              }
            }}
            onPointerMove={fingerMove}
            onPointerDown={fingerDown}
            onPointerUp={(event) => { if (!fingerGone(event)) onPointerUp(event); }}
            onPointerCancel={(event) => { fingerGone(event); if (down.current?.pointerId === event.pointerId) cancelDrag(); }}
            onLostPointerCapture={(event) => { fingerGone(event); if (down.current?.pointerId === event.pointerId) cancelDrag(); }}
            onPointerLeave={() => { last.current = last.current ? { ...last.current, gone: true } : null; setHovered(filter.current.push(performance.now() + 1000, null)); }}
            onContextMenu={(e) => {
              e.preventDefault();
              const p = local(e);
              const x = e.clientX, y = e.clientY;
              if (inFrame(p)) pickPoint(p, candidates => { if (candidates[0] && !chosen.includes(candidates[0])) select(candidates[0]); setMenu({ x, y, candidates }); });
              else setMenu({ x, y });
            }}
            onDragOver={(e) => {
              const k = adding.current;
              if (!k) return;
              const t = dropFor(local(e), k);
              const same = (a: Drop | null, b: Drop | null) => Boolean(a && b && a.parentId === b.parentId && a.index === b.index && a.page?.anchor === b.page?.anchor && a.page?.where === b.page?.where && !a.over && !b.over);
              setDrop((was) => (same(was, t) ? was : t));
              if (t) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
              }
            }}
            onDragLeave={() => setDrop(null)}
            onDrop={(e) => {
              e.preventDefault();
              const k = adding.current;
              // Where the pointer is now (the last dragover may not have been drawn yet).
              const t = k ? dropFor(local(e), k) ?? drop : null;
              adding.current = null;
              setDrop(null);
              if (!k || !t) return;
              if (t.over) addKind(k, undefined, "inside", t.over.anchor, t.over.spot);
              else if (t.page) addKind(k, undefined, t.page.where, t.page.anchor);
              else {
                // Into a place of the tree, at the line shown.
                const need = NEEDS[k];
                const put = (url?: string) => {
                  const node = makeNode(k, shopLang, makeIds(), url);
                  void change(tr("إضافة", "Add"), [{ op: "insert", parentId: t.parentId, index: t.index, node }], node.id);
                };
                if (need) setAsked({ media: need, then: put });
                else put();
              }
            }}
            data-testid="studio-overlay"
            data-shapes={shapes.length}
            data-editing={editing ? "1" : undefined}
          >
            <div className="pointer-events-none absolute overflow-hidden" style={{ left: frameBox.x, top: frameBox.y, width: frameBox.w, height: frameBox.h }}>
              {/* While the Add panel is open (the one panel): where the next thing goes, shown on the page itself. */}
              {onePanel && act === "add" && panelOpen && addAnchor && !editing && !drop && !placing ? (() => {
                const at = shapeOf(addAnchor);
                if (!at) return null;
                const b = at.box;
                const words = say("＋ هون بينضاف|＋ It goes here|＋ זה נכנס לכאן");
                return addWhereNow === "inside" ? (
                  <div className="absolute rounded-md border-2 border-dashed border-emerald-400" style={{ left: b.x - frameBox.x, top: b.y - frameBox.y, width: b.w, height: b.h }} data-testid="studio-add-here" data-where="inside" data-anchor={addAnchor}>
                    <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] text-white">{words}</span>
                  </div>
                ) : (
                  <div className="absolute" style={{ left: b.x - frameBox.x, top: (addWhereNow === "before" ? b.y : b.y + b.h) - frameBox.y - 2, width: b.w }} data-testid="studio-add-here" data-where={addWhereNow} data-anchor={addAnchor}>
                    <div className="h-1 rounded-full bg-emerald-400" />
                    <span className="absolute left-1/4 top-0.5 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] text-white">{words}</span>
                  </div>
                );
              })() : null}
              {(dragPrefs.bounds || dragView || placing || drop) && index ? partBounds(index, shapes, frameBox).map((b) => (
                <div key={`bound-${b.id}`} className={`pointer-events-none absolute border border-dashed ${b.section ? "border-sky-500/80" : "border-violet-500/70"}`} style={{ left: b.box.x - frameBox.x, top: b.box.y - frameBox.y, width: b.box.w, height: b.box.h }} data-testid="studio-bound" data-node={b.id} data-section={b.section ? "1" : undefined}>
                  {b.named ? (
                    <button type="button" tabIndex={-1} disabled={Boolean(dragView || placing || drop) || busy}
                      className={`absolute inset-s-0 max-w-full truncate rounded-ee-md px-1 text-[9px] leading-4 ${dragView || placing || drop ? "pointer-events-none" : "pointer-events-auto cursor-pointer hover:brightness-125"} ${b.id === selected ? "bg-fuchsia-600 text-white" : b.section ? "bg-sky-600/85 text-white" : "bg-violet-600/80 text-white"}`}
                      style={{ top: b.row * BOUND_TAG }} title={say("حدّد هالجزء|Select this part|בחירת החלק הזה")}
                      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); select(b.id); }}
                      data-testid="studio-bound-name" data-node={b.id}>{label(b.id)}</button>
                  ) : null}
                </div>
              )) : null}
              {selNode?.parentId ? outline(selNode.parentId, "parent") : null}
              {hovered && hovered !== selected ? outline(hovered, "hover") : null}
              {cmdOpen && cmdMark?.startsWith("el:") && cmdMark.slice(3) !== selected && cmdMark.slice(3) !== hovered ? outline(cmdMark.slice(3), "hover") : null}
              {outline(selected, "selected")}
              {more.filter((x) => x !== selected).map((x) => outline(x, "selected"))}
              {marquee ? <div className="pointer-events-none absolute border border-sky-400 bg-sky-400/10" style={rel(boxOf(marquee.a, marquee.b))} data-testid="studio-marquee" /> : null}
              {placing ? (
                <div className="pointer-events-none absolute rounded-md border-2 border-dashed border-sky-400 bg-sky-400/10" style={rel(placing.box)} data-testid="studio-placing">
                  <span className="absolute inset-s-0 -top-6 whitespace-nowrap rounded-md bg-sky-500 px-1.5 py-0.5 text-[11px] text-white" dir="ltr" data-testid="studio-placing-at">{placing.offset ? `${placing.offset.x >= 0 ? "+" : ""}${placing.offset.x} · ${placing.offset.y >= 0 ? "+" : ""}${placing.offset.y} px` : `${placing.x}% · ${placing.y}%`}</span>
                  {placing.held ? (
                    <span className="absolute inset-s-0 top-full mt-1 max-w-[20rem] rounded-md bg-amber-500 px-1.5 py-0.5 text-[11px] leading-4 text-black" data-testid="studio-placing-held" data-axis={placing.held}>
                      {placing.held === "x"
                        ? say("بعرض حاويته: صغّري عرضه ليتحرّك عالجنبين، أو طفّي «بيضل جوّا الحاوية تبعه» من قائمة السحب.|As wide as its holder: make it narrower to move it sideways, or turn off “Stays inside its holder” in Dragging.|ברוחב המכל שלו: הקטינו את הרוחב כדי להזיז לצדדים, או כבו «נשאר בתוך המכל» בתפריט הגרירה.")
                        : say("بطول حاويته: صغّري ارتفاعه ليتحرّك فوق وتحت، أو طفّي «بيضل جوّا الحاوية تبعه» من قائمة السحب.|As tall as its holder: make it shorter to move it up and down, or turn off “Stays inside its holder” in Dragging.|בגובה המכל שלו: הקטינו את הגובה כדי להזיז למעלה ולמטה, או כבו «נשאר בתוך המכל» בתפריט הגרירה.")}
                    </span>
                  ) : null}
                </div>
              ) : null}
              {dragView?.pushed.map((x) => (
                <div key={`push-${x.id}`} className="pointer-events-none absolute rounded-md border-2 border-dashed border-amber-400 bg-amber-400/10" style={rel(x.box)} data-testid="studio-pushed" data-node={x.id} />
              ))}
              {dragView?.touching.map((x) => {
                const b = dragView.pushed.find((y) => y.id === x)?.box ?? shapeOf(x)?.box;
                return b ? <div key={`touch-${x}`} className="pointer-events-none absolute rounded-md ring-2 ring-amber-300" style={rel(b)} data-testid="studio-touching" data-node={x} /> : null;
              })}
              {dragView?.into ? (
                <div className="pointer-events-none absolute rounded-md border-2 border-dashed border-emerald-400/80 bg-emerald-400/5" style={rel(dragView.into.box)} data-testid="studio-into" data-node={dragView.into.id}>
                  <span className="absolute inset-s-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-emerald-500 px-1.5 py-0.5 text-[11px] text-white">
                    {tr("لجوّا", "Into")} {label(dragView.into.id)}
                  </span>
                </div>
              ) : null}
              {drop ? (
                <>
                  <div className="pointer-events-none absolute rounded-md border-2 border-dashed border-emerald-400/80 bg-emerald-400/5" style={rel(drop.box)} data-testid="studio-drop" data-drop={drop.over ? "over" : drop.page ? "page" : "inside"}>
                    {drop.over || drop.page ? (
                      <span className="absolute inset-s-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-emerald-500 px-1.5 py-0.5 text-[11px] text-white">
                        {drop.over ? `${tr("فوق القسم", "Over the section")} · ${Math.round(drop.over.spot.x)}% · ${Math.round(drop.over.spot.y)}%` : tr("قسم جديد هون", "A new section here")}
                      </span>
                    ) : null}
                  </div>
                  <div className="pointer-events-none absolute rounded-full bg-emerald-400" style={rel(drop.line)} />
                </>
              ) : null}
              {/* A quick way to add before or after the selected page item, on its edges. */}
              {!drop && !editing && !focus && selected && index && selected !== index.root
                ? (() => {
                    const c = insertCtx((x) => `__${x}`);
                    const item = c ? pageItemOf(c, selected) : null;
                    const s = item ? shapeOf(item) : null;
                    const seen = s ? visiblePart(s.box, frameBox) : null;
                    if (!item || !seen) return null;
                    const pill = (where: Where, y: number) =>
                      c && insertOps(c, item, probe("heading"), where) ? (
                        <button
                          key={where}
                          type="button"
                          className="pointer-events-auto absolute inset-s-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-500 px-2.5 py-0.5 text-[11px] font-medium text-white shadow-lg hover:bg-accent-400"
                          style={{ top: y - frameBox.y }}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => {
                            select(item);
                            setAddWhere(where);
                            if (phone) openSheet("add");
                            else setLeftTab("add");
                          }}
                          data-testid={`studio-add-${where}`}
                        >
                          + {where === "before" ? tr("إضافة قبل", "Add before") : tr("إضافة بعد", "Add after")}
                        </button>
                      ) : null;
                    return [seen.above ? null : pill("before", seen.box.y + 2), seen.below ? null : pill("after", seen.box.y + seen.box.h - 2)];
                  })()
                : null}
              {handles.map((h) => {
                const live = resize && resize.colsId === handleCols && resize.i === h.i ? resize : null;
                const share = live ? live.w12[h.i] / (live.w12[h.i] + live.w12[h.i + 1]) : null;
                const x = share === null ? h.x : h.rtl ? h.right - share * (h.right - h.left) : h.left + share * (h.right - h.left);
                return (
                  <div
                    key={h.i}
                    role="separator"
                    aria-orientation="vertical"
                    tabIndex={0}
                    aria-label={tr("الخط بين خليتين: اسحبه أو استعمل الأسهم", "The line between two cells: drag it or use the arrows")}
                    className="group pointer-events-auto absolute -translate-x-1/2 cursor-col-resize touch-none outline-hidden"
                    style={{ left: x - frameBox.x, top: h.y - frameBox.y, width: 14, height: h.h }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const start = twelfths(h.widths);
                      setResize({ colsId: handleCols!, i: h.i, start, w12: start });
                    }}
                    onPointerMove={(e) => {
                      e.stopPropagation();
                      if (!live) return;
                      const p = local(e);
                      const w12 = dragLine(live.start, h.i, h.rtl ? (h.right - p.x) / (h.right - h.left) : (p.x - h.left) / (h.right - h.left));
                      if (w12.join() !== live.w12.join()) setResize({ ...live, w12 });
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      setResize(null);
                      if (live && live.w12.join() !== live.start.join()) commitWidths(live.colsId, live.w12);
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                      e.preventDefault();
                      e.stopPropagation();
                      const w12 = twelfths(h.widths);
                      const d = (e.key === "ArrowRight" ? 1 : -1) * (h.rtl ? -1 : 1);
                      w12[h.i] += d;
                      w12[h.i + 1] -= d;
                      if (w12[h.i] >= 1 && w12[h.i + 1] >= 1) commitWidths(handleCols!, w12);
                    }}
                    data-testid="studio-col-handle"
                  >
                    <span className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 rounded-full bg-accent-400/70 group-hover:bg-accent-300 group-focus-visible:bg-accent-200" />
                    {live ? (
                      <span className="absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-accent-500 px-1.5 py-0.5 text-[11px] text-white" dir="ltr" data-testid="studio-col-share">
                        {h.rtl ? `${live.w12[h.i + 1]}/12 · ${live.w12[h.i]}/12` : `${live.w12[h.i]}/12 · ${live.w12[h.i + 1]}/12`}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
            {barShown && selected && barList.length ? (
              <ElementBar
                key={selected} node={selected} acts={barList} box={barShown.box} area={canvas} mod={modKey()} name={label(selected)}
                run={barRun} basics={barBasics} colours={barColours(barNode?.type)} link={selFree ? linkOf(selFree.type) : []}
                size={barSize} onHide={barAway}
              />
            ) : null}
          </div>
          {focus ? <FocusMask box={shapeOf(focus.id)?.box ?? null} area={canvas} /> : null}
          {videoEditor && focus && nodeOf(focus.id)?.type === "video" ? (
            <VideoEditor
              key={focus.id}
              node={nodeOf(focus.id)!}
              busy={busy}
              abs={(src) => (src.startsWith("/") ? new URL(src, origin).toString() : src)}
              onClose={() => setVideoEditor(false)}
              onSave={async (project) => {
                const n = nodeOf(focus.id)!;
                const props = (n.props ?? {}) as Record<string, unknown>;
                try {
                  const made = await makeVideo(project);
                  await change(say("محرّر الفيديو|The video editor|עורך הווידאו"), [{ op: "setProps", nodeId: n.id, props: { ...props, src: made.url, ...(made.poster ? { poster: made.poster } : {}), edit: { project } } }]);
                  return null;
                } catch (e) {
                  return getApiErrorMessage(e);
                }
              }}
            />
          ) : null}
          {(() => {
            const n = focus ? nodeOf(focus.id) : undefined;
            const sp = n?.type === "image" ? ((n.props as Record<string, unknown> | undefined)?.sparkle as Sparkle | undefined) : undefined;
            const fb = n ? shapeOf(n.id)?.box : undefined;
            if (!n || !sp?.points?.length || !fb) return null;
            const props = (n.props ?? {}) as Record<string, unknown>;
            const chosenStar = focus?.part && /^s\d+$/.test(focus.part.id) ? Number(focus.part.id.slice(1)) : null;
            return (
              <SparkleHandles
                box={fb} points={sp.points} chosen={chosenStar} busy={busy}
                onPick={(i) => setFocus((f) => (f ? { ...f, part: { id: `s${i}`, kind: "star", depth: 0, label: `${say("نجمة|Star|כוכב")} ${i + 1}` } } : f))}
                onMove={(i, at) => void change(say("تحريك نجمة|Move a star|הזזת כוכב"), [{ op: "setProps", nodeId: n.id, props: { ...props, sparkle: { ...sp, points: sp.points.map((x, j) => (j === i ? { ...x, ...at } : x)) } } }])}
                onRemove={(i) => {
                  const points = sp.points.filter((_, j) => j !== i);
                  setFocus((f) => (f ? { ...f, part: null } : f));
                  void change(say("شيل نجمة|Remove a star|הסרת כוכב"), [{ op: "setProps", nodeId: n.id, props: { ...props, sparkle: points.length ? { ...sp, points } : undefined } }]);
                }}
              />
            );
          })()}
          {focusArt && artInfo?.nodeId === focusArt && layout ? (
            <div className="pointer-events-none absolute overflow-hidden" style={{ left: frameBox.x, top: frameBox.y, width: frameBox.w, height: frameBox.h }} data-testid="studio-art-parts">
              {artInfo.parts.filter((x) => x.tag !== "g").map((x) => {
                const b = toScreen(x.rect, layout.scroll, pan, zoom);
                const on = focus?.part?.id === x.id;
                return <div key={x.id} className={`absolute rounded-xs ${on ? "border-2 border-sky-400" : "border border-dashed border-white/35"}`} style={rel(b)} data-testid="studio-art-part" data-part={x.id} data-on={on ? "1" : undefined} />;
              })}
            </div>
          ) : null}
          {(() => {
            const part = focus?.part;
            const n = focusArt ? nodeOf(focusArt) : undefined;
            const art = (n?.props as Record<string, unknown> | undefined)?.art as { nodes: unknown } | undefined;
            const info = part && artInfo?.nodeId === focusArt ? artInfo.parts.find((x) => x.id === part.id) : undefined;
            const shapeNode = part && art ? (part.id.split(".").map(Number).reduce<{ t: string; a: Record<string, string>; c?: unknown[] } | undefined>((at, i, k) => (k === 0 ? (art.nodes as Array<{ t: string; a: Record<string, string>; c?: unknown[] }>)[i] : (at?.c as Array<{ t: string; a: Record<string, string>; c?: unknown[] }> | undefined)?.[i]), undefined)) : undefined;
            if (!n || !part || !info?.ctm || !layout || shapeNode?.t !== "path" || !shapeNode.a.d) return null;
            const toCanvas: Matrix = [zoom, 0, 0, zoom, pan.x - layout.scroll.x * zoom, pan.y - layout.scroll.y * zoom];
            return (
              <PathHandles
                key={`${n.id}:${part.id}`}
                d={shapeNode.a.d}
                matrix={compose(toCanvas, info.ctm)}
                area={canvas}
                busy={busy}
                onLive={(d) => send({ type: "artPreview", nodeId: n.id, part: part.id, d })}
                onDone={(d) => {
                  const props = (n.props ?? {}) as Record<string, unknown>;
                  void change(say("نقاط المسار|The path's points|נקודות הנתיב"), [{ op: "setProps", nodeId: n.id, props: { ...props, art: withArtAttrs(props.art as Parameters<typeof withArtAttrs>[0], part.id, { d }) } }]);
                }}
              />
            );
          })()}
          {focus?.lite ? (
            <div className="pointer-events-auto absolute inset-x-3 top-2 z-6 flex items-center gap-2 rounded-xl border border-white/10 bg-surface-950/90 px-2 py-1.5 text-xs shadow-xl backdrop-blur-sm" data-testid="studio-focus-bar" data-group="lite" onPointerDown={(e) => e.stopPropagation()}>
              <span className="min-w-0 flex-1 truncate text-white/80">✎ {label(focus.id)}</span>
              <span className="hidden text-white/35 sm:inline">{say("Esc للرجوع|Esc to go back|Esc לחזרה")}</span>
              <button type="button" className="rounded-lg bg-white/8 px-2 py-1 hover:bg-white/[0.14]" onClick={closeFocus} data-testid="studio-focus-exit">{say("رجوع|Back|חזרה")}</button>
            </div>
          ) : null}
          {focus && !focus.lite && index && nodeOf(focus.id) ? (
            <FocusBar
              group={focusGroup(nodeOf(focus.id)!)}
              crumbs={focusCrumbs()}
              current={selected}
              part={focus.part ? focusParts(nodeOf(focus.id)!, index).find((x) => x.id === focus.part!.id) ?? focus.part : null}
              showAll={focusAll}
              onCrumb={(cid, inside) => {
                if (inside) {
                  select(cid);
                  setFocus({ ...focus, part: null });
                } else {
                  closeFocus();
                  select(cid, true);
                }
              }}
              onPart={() => undefined}
              onShowAll={setFocusAll}
              onExit={closeFocus}
            />
          ) : null}
          {selFree && selShape && !editing && !directGeometrySafe(selFree.id) ? (() => {
            const why = planeTrouble(selFree.id) ?? "own";
            const reasons: Record<string, string> = {
              size: "هالعنصر ما إله عرض أو طول هلأ، فما في شي ينمسك.|This element has no width or height right now, so there is nothing to hold.|לאלמנט הזה אין כרגע רוחב או גובה, אז אין במה לאחוז.",
              own: "هالعنصر مدوّر بالعمق (ثلاثي أبعاد)، فما بينسحب بالماوس.|This element is turned into depth (3D), so it can't be dragged by hand.|האלמנט הזה מסובב לעומק (תלת־ממד), ולכן אי אפשר לגרור אותו ביד.",
              ancestor: "الجزء اللي حاوي هالعنصر مدوّر بالعمق أو مكبّر بطريقة خاصة، فما بينسحب بالماوس.|The part that holds this element is turned into depth or scaled in a special way, so it can't be dragged by hand.|החלק שמכיל את האלמנט מסובב לעומק או מוגדל באופן מיוחד, ולכן אי אפשר לגרור אותו ביד.",
              holder: "الجزء اللي حاوي هالعنصر ما إله مساحة (طوله أو عرضه صفر)، فما في محل ينحط فيه.|The part that holds this element has no room (its height or width is nothing), so there is nowhere to place it.|לחלק שמכיל את האלמנט אין מקום (הגובה או הרוחב שלו אפס), ולכן אין היכן למקם אותו.",
              measure: "ما قدرنا نقيس مكان هالعنصر هلأ (في شي لسا عم يتحرك، أو ترتيب غير عادي).|This element's place couldn't be measured just now (something is still moving, or an unusual layout).|לא הצלחנו למדוד את מיקום האלמנט כרגע (משהו עדיין זז, או פריסה חריגה).",
            };
            return (
              <div role="status" className="pointer-events-auto absolute bottom-3 inset-s-3 max-w-sm space-y-2 rounded-lg bg-black/85 px-3 py-2 text-xs leading-5 text-white/85 shadow-lg" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} data-testid="studio-stuck" data-why={why}>
                <div>{say(reasons[why] ?? reasons.measure)}</div>
                <div className="text-white/60">{say("فيك تغيّر مكانه وحجمه من لوحة «المكان والحجم»، أو ترجّعه لمكانه الطبيعي بين العناصر وبعدها بينسحب عادي.|You can change its place and size in the “Place and size” panel, or put it back in its rows, where it drags as usual.|אפשר לשנות את המיקום והגודל בלוח ״מיקום וגודל״, או להחזיר אותו לשורות, ושם הוא נגרר כרגיל.")}</div>
                <div className="flex flex-wrap gap-1">
                  <button type="button" className="rounded-md bg-white/15 px-2 py-1 text-white hover:bg-white/25 disabled:opacity-40" disabled={busy} onClick={() => backInRows(selFree)} data-testid="studio-stuck-reset">{say("رجّعه لمكانه بالصف|Put it back in its rows|החזר אותו לשורות")}</button>
                  <button type="button" className="rounded-md bg-white/10 px-2 py-1 text-white/85 hover:bg-white/20 disabled:opacity-40" disabled={busy} onClick={() => void reload()} data-testid="studio-stuck-measure">{say("قيس من جديد|Measure again|מדוד שוב")}</button>
                  {index?.nodes.get(selFree.id)?.parentId && index.nodes.get(selFree.id)!.parentId !== index.root ? <button type="button" className="rounded-md bg-white/10 px-2 py-1 text-white/85 hover:bg-white/20" onClick={() => select(index.nodes.get(selFree.id)!.parentId!)} data-testid="studio-stuck-holder">{say("حدّد الجزء اللي حاويه|Pick the part that holds it|בחר את החלק שמכיל אותו")}</button> : null}
                </div>
              </div>
            );
          })() : null}
          {selFree && !multi && !editing && !placing && !drop && selShape && directGeometrySafe(selFree.id) && !["section", "cell", "columns", "page"].includes(selFree.type) ? (
            <SelectionHandles
              key={`${selFree.id}:${screen}`}
              box={selShape.box}
              geometry={handleGeometry(selFree)}
              proportional={scaleContents && Boolean(selFree.children?.length)}
              ratioLimits={scaleContents && selFree.children?.length && itemOf(selFree.id)?.size ? handle => scaleContentsLimits(selFree, screen, itemOf(selFree.id)!.size!, handle) : undefined}
              zoom={zoom * parentScaleOf(selFree.id) * Math.max(.1, Number(shownLook(selFree, screen, "scale") ?? 1))}
              frame={sizeOf(selFree.id) ? { w: sizeOf(selFree.id)!.w * parentScaleOf(selFree.id) * Number(shownLook(selFree, screen, "scale") ?? 1), h: sizeOf(selFree.id)!.h * parentScaleOf(selFree.id) * Number(shownLook(selFree, screen, "scale") ?? 1), rotation: Number(shownLook(selFree, screen, "rotateZ") ?? 0) } : undefined}
              sides={["heading", "text"].includes(selFree.type) ? "width" : "all"}
              turn={itemOf(selFree.id)?.parentScale===null||Number(shownLook(selFree,screen,"rotateX")??0)||Number(shownLook(selFree,screen,"rotateY")??0)?null:Number(shownLook(selFree, screen, "rotateZ") ?? 0)}
              local={local}
              onSizeLive={(w, h, gesture) => {
                if (motionLive) { setMotionLive(false); send({ type: "motionLive", on: false }); }
                previewGeometry(resizeOps(selFree, w, h, gesture));
              }}
              onSize={(w, h, gesture) => void change(tr("الحجم", "Size"), resizeOps(selFree, w, h, gesture)).finally(clearGeometry)}
              onCancel={() => { clearGeometry(); send({ type: "previewLook", nodeId: selFree.id, vars: { "--pt-rz": `${Number(shownLook(selFree, screen, "rotateZ") ?? 0)}deg` } }); }}
              onReset={() => void change(tr("الحجم الطبيعي", "Natural size"), [styleOp(selFree, screen, { width: null, height: null, maxWidth: null, minHeight: null, ...(scaleContents && selFree.children?.length ? { scale: null } : {}) })])}
              onTurnLive={(deg) => send({ type: "previewLook", nodeId: selFree.id, vars: { "--pt-rz": `${deg}deg` } })}
              onTurn={(deg) => void change(tr("دوران", "Turn"), [styleOp(selFree, screen, { rotateZ: deg || null })])}
            />
          ) : null}
          {/* A part of a theme library piece (a headline, a card, a drawing): its own handles. A side or a corner sizes
              it, the knob turns it; both are kept in its look, for the screen shown (the shop's css.ts libPlace). */}
          {(() => {
            if (selExtra?.kind !== "detail" || !lookTarget || !lookSel || !selShape || multi || editing || placing || drop || styleState !== "normal") return null;
            if (index?.nodes.get(selExtra.owner.slice(2))?.node.type !== "lib") return null;
            const measured = layout?.items.find(item => item.kind === "detail" && item.owner === selExtra.owner && item.key === selExtra.key);
            const inline = measured?.kind === "detail" && measured.geometry?.inline === true;
            const target = lookTarget.target;
            const own = (lookSel.style?.[screen] ?? {}) as Record<string, unknown>;
            const turn = Number(shownLook(lookSel, screen, "rotateZ") ?? 0);
            const tipped = Boolean(Number(shownLook(lookSel, screen, "rotateX") ?? 0) || Number(shownLook(lookSel, screen, "rotateY") ?? 0));
            const keep = (label: string, patch: Record<string, unknown>) => {
              const style: Record<string, unknown> = { ...own, ...(inline ? { inlineBox: true } : {}), ...patch };
              for (const k of Object.keys(style)) if (style[k] === null) delete style[k];
              void change(label, [{ op: "setLookStyle", target, kind: lookTarget.kind, screen, style }]).finally(() => send({ type: "previewLook", target, vars: null }));
            };
            const px = (v: number) => `${Math.round(Math.max(8, Math.min(4000, v)))}px`;
            return (
              <SelectionHandles
                key={`${selected}:${screen}`}
                box={selShape.box}
                zoom={zoom}
                sides={lookTarget.kind === "text" ? "width" : "all"}
                turn={tipped ? null : turn}
                local={local}
                onSizeLive={(w, h) => {
                  if (motionLive) { setMotionLive(false); send({ type: "motionLive", on: false }); }
                  send({ type: "previewLook", target, vars: {}, inlineBox: inline, size: { ...(w !== null ? { w } : {}), ...(h !== null ? { h } : {}) } });
                }}
                onSize={(w, h) => keep(tr("الحجم", "Size"), { ...(w !== null ? { width: px(w) } : {}), ...(h !== null ? { height: px(h) } : {}) })}
                onCancel={() => send({ type: "previewLook", target, vars: null })}
                onReset={() => keep(tr("الحجم الطبيعي", "Natural size"), { width: null, height: null })}
                onTurnLive={(deg) => send({ type: "previewLook", target, inlineBox: inline, vars: { "--pt-rz": `${deg}deg` } })}
                onTurn={(deg) => keep(tr("دوران", "Turn"), { rotateZ: deg || null })}
              />
            );
          })()}
          {keysOpen ? <ShortcutsDialog onClose={() => setKeysOpen(false)} /> : null}
          {/* A tour of the first-time card going on (Welcome.tsx): its note by the place it points at. */}
          {tour ? <GuideTour task={tour} picked={selected} onEnd={(done) => { setTour(null); if (done) toast.success(phone ? say("هيك بتنعمل. الجولات بترجع من «⋯» فوق.|That's how it's done. The tours come back from «⋯» at the top.|כך עושים את זה. הסיורים חוזרים מ«⋯» למעלה.") : say("هيك بتنعمل. الجولات بترجع من «؟ مساعدة».|That's how it's done. The tours come back from «? Help».|כך עושים את זה. הסיורים חוזרים מ«? עזרה».")); }} /> : null}
          {cmdOpen ? (
            <CommandBar
              onClose={() => setCmdOpen(false)} commands={commandList()} settings={settingCommands} drawSettings={drawSettings} onMark={setCmdMark}
              suggest={["do:addPanel", "add:section", "do:theme", "do:sections", "do:publish"]}
              addNote={index ? `${say("بينضاف|Goes|נוסף")} ${addTarget}` : undefined}
            />
          ) : null}
          <Guides
            guides={guides}
            gaps={dragView?.marks.length ? dragView.marks : altHeld && selShape && hovered && hovered !== selected && shapeOf(hovered) ? gapsBetween(selShape.box, shapeOf(hovered)!.box) : []}
            zoom={zoom}
          />
          {!layout ? (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 text-center text-sm text-white/55" data-testid="studio-waiting">
              {ticketError
                ? `${tr("ما انفتحت المعاينة", "The preview didn't open")}: ${ticketError}`
                : silent
                  ? tr("المتجر ما ردّ. لازم يكون عنوان لوحة الإدارة مضاف بإعدادات المتجر (ADMIN_ORIGIN).", "The store didn't answer. The admin's address has to be in the store's settings (ADMIN_ORIGIN).")
                  : tr("عم نفتح الصفحة…", "Opening the page…")}
            </div>
          ) : null}
        </main>
        {toolStrip}
        </div>

        {phone ? phoneSheet() : sheet && index ? (
          // Tablets: what's selected (the layers have their own column). A phone has its own sheet (phoneSheet).
          <div className="fixed inset-x-0 bottom-0 z-50 max-h-[55vh] overflow-y-auto rounded-t-2xl border-t border-white/10 bg-surface-950 p-2 shadow-2xl lg:hidden" data-testid="studio-sheet">
            <div className="flex justify-end">
              <button type="button" onClick={() => setSheet(false)} className="h-7 w-7 rounded-lg text-white/60 hover:bg-white/6" aria-label={tr("إغلاق", "Close")} data-testid="studio-sheet-close">×</button>
            </div>
            {(selected || themeOpen || siteOpen) && leftTab !== "add" ? <div className="mb-3 border-b border-white/8 px-1 pb-3 text-sm">{inspector()}</div> : null}
            <div className="md:hidden">
              {leftTabs}
              {leftTab === "add"
                ? addPanel()
                : leftTab === "styles"
                  ? <SiteStylesList ss={ss} selected={siteSel} canPublish={canPublish} onPick={setSiteSel} />
                  : layersList((sid) => {
                    select(sid, true);
                    setSheet(false);
                  })}
            </div>
          </div>
        ) : null}

        {besidePlaced && besideShape && !dragBusy ? (
          <BesideStrips
            place={besidePlaced} groups={inspGroups} active={inspOpen ? (foldOn ? foldOpen : inspGroup) : null}
            // (With the lines, a strip opens its line; the one open, pressed again, takes the panel off the page.)
            onPick={(g) => { if (g === (foldOn ? foldOpen : inspGroup) && inspOpen) setInspOpen(false); else { setInspGroup(g); setInspOpen(true); if (foldOn) setFold({ for: selected, open: g }); } }}
            onAdd={() => setLeftTab("add")}
          />
        ) : null}
        {besidePlaced && besideLone && !dragBusy ? (
          <button
            type="button" onClick={besideToggle} aria-pressed={besideShown}
            className={`fixed z-30 hidden h-8 w-8 place-items-center rounded-full border text-sm shadow-lg lg:grid ${besideShown ? "border-accent-400 bg-accent-500 text-white" : "border-white/12 bg-surface-950/95 text-white/80 hover:bg-accent-500/30 hover:text-white"}`}
            style={{ left: besidePlaced.panel.left + 288 - 32, top: besidePlaced.panel.top }}
            title={say("لوحة الإعدادات|The settings panel|לוח ההגדרות")} aria-label={say("لوحة الإعدادات|The settings panel|לוח ההגדרות")} data-testid="studio-insp-show"
          >
            <span aria-hidden="true">⚙</span>
          </button>
        ) : null}
        {phone || (onePanel && !besidePlaced) ? null : (
        <aside
          className={besidePlaced ? "fixed z-30 hidden w-72 overflow-y-auto rounded-2xl border border-white/12 bg-surface-950/95 p-3 text-sm shadow-2xl backdrop-blur-sm lg:block" : "hidden w-64 shrink-0 overflow-y-auto border-s border-white/8 p-3 text-sm lg:block"}
          style={besidePlaced ? {
            left: besidePlaced.panel.left, top: besidePlaced.panel.top + (besideLone ? 40 : 0), maxHeight: besidePlaced.panel.maxHeight - (besideLone ? 40 : 0),
            // Closed (from its tab, its ✕ or its button), or nothing selected and not asked for: off the page.
            // During a drag: out of the way.
            ...(besideShown ? {} : { display: "none" }),
            ...(dragBusy ? { visibility: "hidden" as const } : {}),
          } : undefined}
          aria-label={tr("العنصر المحدد", "Selected element")} data-testid="studio-info" data-dock={besidePlaced ? "beside" : "side"} data-side={besidePlaced?.side}
          onPointerDown={besidePlaced ? (e) => e.stopPropagation() : undefined}
        >
          <InspectorJump
            watch={`${selected ?? ""}:${focus?.id ?? ""}`}
            sections={sections} fold={foldOn} tabs={!(besidePlaced && besideShape)} active={foldOn ? foldOpen : inspGroup} onActive={setInspGroup} onGroups={setInspGroups}
            onSections={(on) => { setSections(on); saveSections(on); }}
            dock={dock} onDock={wide ? (d) => { setDock(d); saveDock(d); } : undefined}
            onHide={besidePlaced ? besideToggle : undefined}
            ask={inspAsk}
          />
          <InspectorFold.Provider value={foldState}>{inspector()}</InspectorFold.Provider>
        </aside>
        )}
      </div>

      {/* Smaller screens: what's selected, under the canvas (a phone: its own bar, with the five jobs). */}
      {phone ? phoneBar() : selected && index ? (
        <div className="flex items-center gap-2 border-t border-white/8 px-3 py-2 text-xs lg:hidden" data-testid="studio-bar">
          <span className="min-w-0 flex-1 truncate">{label(selected)}</span>
          {selExtra?.kind === "slot" && selExtra.edit !== "media" ? <button type="button" onClick={() => startText(selected)} className="rounded-lg bg-accent-500 px-2 py-1 text-white" data-testid="studio-bar-edit">{tr("كتابة", "Write")}</button> : null}
          <button type="button" onClick={() => setSheet(true)} className="rounded-lg bg-white/6 px-2 py-1" data-testid="studio-bar-more">{tr("إعدادات", "Settings")}</button>
          {parentOf(selected) ? <button type="button" onClick={() => select(parentOf(selected), true)} className="rounded-lg bg-white/6 px-2 py-1">{tr("الأب (Esc)", "Parent (Esc)")}</button> : null}
        </div>
      ) : null}

      {/* A picture or clip for what's being added: from the library (with upload), or a clip's link. */}
      <MediaLibraryModal
        open={asked?.media === "image"}
        onClose={() => setAsked(null)}
        title={tr("صورة", "Picture")}
        onSelect={(u) => {
          const a = asked;
          setAsked(null);
          a?.then(u);
        }}
      />
      <VideoPickerModal
        open={asked?.media === "video" && askedUrl === ""}
        onClose={() => setAsked(null)}
        onPick={({ url }) => {
          const a = asked;
          setAsked(null);
          a?.then(url);
        }}
      />
      {asked?.media === "video" ? (
        <div className="fixed bottom-4 inset-s-1/2 z-70 w-[min(28rem,92vw)] -translate-x-1/2 space-y-1 rounded-xl border border-white/10 bg-surface-950 p-3 text-xs shadow-2xl" data-testid="studio-video-link">
          <label className="block text-[11px] text-white/55">
            {tr("أو رابط فيديو (MP4، https)", "Or a video link (MP4, https)")}
            <input dir="ltr" className="mt-1 w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1.5 text-xs text-white" value={askedUrl} onChange={(e) => setAskedUrl(e.target.value)} placeholder="https://…/clip.mp4" data-testid="studio-video-link-url" />
          </label>
          <div className="flex gap-1">
            <button
              type="button"
              className="rounded-lg bg-accent-500 px-2 py-1 text-white disabled:opacity-40"
              disabled={!/^(\/(?!\/)|https:\/\/)[^\s<>"'`\\]+$/i.test(askedUrl.trim())}
              onClick={() => {
                const a = asked;
                const u = askedUrl.trim();
                setAsked(null);
                setAskedUrl("");
                a?.then(u);
              }}
              data-testid="studio-video-link-add"
            >
              {tr("إضافة", "Add")}
            </button>
            <button type="button" className="rounded-lg bg-white/[0.06] px-2 py-1" onClick={() => { setAsked(null); setAskedUrl(""); }}>{tr("إلغاء", "Cancel")}</button>
          </div>
        </div>
      ) : null}

      {menu ? <ContextMenu at={menu} items={menuItems()} onClose={() => setMenu(null)} /> : null}
      {asking?.kind === "publish" && pageQ.data ? <PagePublishDialog key={`${id}:${asking.force}`} page={pageQ.data} force={asking.force} busy={busy} initialOptions={asking.options} onClose={() => setAsking(null)} onConfirm={(options) => publish(asking.force, options)}
        extra={draft?.tree.root ? (
          <SpeedCheck
            pageId={id} lab={labShown}
            fixes={lightenAll(draft.tree.root).length}
            onLighten={() => { const root = latest.current?.tree.root; setAsking(null); if (root) void change(say("خفّف الكل|Lighten them all|הקל על כולם"), lightenAll(root).map((f): PagesAPI.PageDraftOp => ({ op: "setProps", nodeId: f.id, props: f.props }))); }}
          />
        ) : null}
      /> : null}
      <ConfirmDialog
        open={asking !== null && asking.kind !== "publish"}
        variant={asking?.kind === "delete" || asking?.kind === "deleteMany" || asking?.kind === "deleteBlock" || (asking?.kind === "publish" && asking.force) ? "danger" : "warning"}
        isLoading={busy || themeSaving}
        title={
          asking?.kind === "delete" ? (asking.tree ? tr("حذف العنصر؟", "Delete the element?") : tr("حذف القسم؟", "Delete the section?"))
          : asking?.kind === "deleteMany" ? tr(`حذف ${asking.ids.length} عناصر؟`, "Delete {0} elements?", [asking.ids.length])
          : asking?.kind === "publish" ? (asking.force ? tr("الصفحة تغيّرت من مكان تاني", "The page changed elsewhere") : tr("نشر التغييرات؟", "Publish the changes?"))
          : asking?.kind === "discard" ? tr("إلغاء المسودة؟", "Discard the draft?")
          : asking?.kind === "deleteBlock" ? tr("حذف البلوك؟", "Delete the block?")
          : tr("حفظ الثيم لكل المتجر؟", "Save the theme for the whole store?")
        }
        message={
          asking?.kind === "delete" ? (asking.tree
            ? `${asking.name}. ${tr("بيروح من المسودة مع كل اللي جوّاه، وبيرجع بالتراجع.", "It leaves the draft with everything inside it, and comes back with undo.")}`
            : `${asking.name}. ${tr("بيروح من المسودة، وبيرجع بالتراجع أو بإلغاء المسودة. بالمتجر بينحذف بس بعد النشر.", "It leaves the draft, and comes back with undo or by discarding the draft. The store loses it only after publishing.")}`)
          : asking?.kind === "deleteMany" ? tr("بيروحوا من المسودة مع كل اللي جوّاهم، وبيرجعوا بالتراجع.", "They leave the draft with everything inside them, and come back with undo.")
          : asking?.kind === "publish" ? (asking.force
            ? tr("انحفظت تغييرات على الصفحة بعد ما بلشت المسودة. النشر هلّق بيكتب المسودة فوقها. نسخة من الحالية بتنحفظ بالسجل.", "The page was changed after the draft began. Publishing now writes the draft over it. A copy of the current one is kept in the history.")
            : tr("الزبائن رح يشوفوا الصفحة متل ما هي هون. نسخة من المنشورة هلّق بتنحفظ بالسجل.", "Customers will see the page as it is here. A copy of what's live now is kept in the history."))
          : asking?.kind === "discard" ? tr("كل التغييرات اللي مش منشورة بتروح، والصفحة بترجع متل المنشورة.", "Every unpublished change goes, and the page goes back to what's live.")
          : asking?.kind === "deleteBlock" ? `${asking.block.name}. ${asking.block.uses ? tr(`مربوط بـ ${asking.block.uses} صفحات: هالأماكن ما رح يبيّن فيها إشي.`, "Linked on {0} pages: nothing will show in those places.", [asking.block.uses]) : tr("مش مربوط بأي صفحة.", "It isn't linked on any page.")} ${tr("النسخ اللي انحطت كنسخة بتضل.", "Copies placed as copies stay.")}`
          : tr("الثيم بيتغيّر لكل صفحات المتجر فوراً، مش بس هالصفحة.", "The theme changes for every page of the store right away, not only this one.")
        }
        confirmText={asking?.kind === "delete" || asking?.kind === "deleteMany" || asking?.kind === "deleteBlock" ? tr("حذف", "Delete") : asking?.kind === "publish" ? tr("نشر", "Publish") : asking?.kind === "discard" ? tr("إلغاء المسودة", "Discard draft") : tr("حفظ", "Save")}
        onClose={() => setAsking(null)}
        onConfirm={async () => {
          const a = asking;
          if (!a) return;
          if (a.kind === "delete") {
            setAsking(null);
            // (Unpicked once it is out, unless something else was picked meanwhile: the bar on the element, ر6, makes
            // taking one out and picking the next a moment's work.)
            if (await run(tr("حذف", "Delete"), [{ op: "remove", nodeId: a.nodeId }])) setSelected((s) => (s === a.nodeId ? null : s));
          } else if (a.kind === "deleteMany") {
            setAsking(null);
            if (await run(tr("حذف", "Delete"), a.ids.map((x): PagesAPI.PageDraftOp => ({ op: "remove", nodeId: x })))) {
              setSelected((s) => (s && a.ids.includes(s) ? null : s));
              setMore((m) => m.filter((x) => !a.ids.includes(x)));
            }
          } else if (a.kind === "deleteBlock") {
            setAsking(null);
            try {
              await PagesAPI.deletePage(a.block.id);
              void qc.invalidateQueries({ queryKey: ["page-blocks"] });
              reload();
            } catch (e) {
              toast.error(tr("ما انحذف البلوك", "The block wasn't deleted"), { description: getApiErrorMessage(e) });
            }
          } else if (a.kind === "publish") await publish(a.force);
          else if (a.kind === "discard") await discard();
          else {
            setAsking(null);
            await saveTheme();
          }
        }}
      />
      <LibraryBrowser
        open={libraryOpen}
        busy={busy || !index}
        onClose={() => setLibraryOpen(false)}
        onPick={(id) => { setLibraryOpen(false); addKind(`lib:${id}`); }}
      />
      <DynamicThemeDialog
        open={dynamicOpen}
        onClose={() => setDynamicOpen(false)}
        lang={shopLang}
        busy={busy || !index}
        hasContent={pageKids.length > 0}
        onUse={placeDynamicTheme}
      />
      <TemplatesGallery
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        lang={shopLang}
        family={templateFamily}
        colours={templateColours}
        pics={productPics.data ?? []}
        busy={busy}
        here={pageItemNode ? label(pageItemNode.id) : null}
        pageName={pageQ.data?.name ?? ""}
        storeName={{ ar: storeNameOf(settings.data, "ar"), en: storeNameOf(settings.data, "en"), he: storeNameOf(settings.data, "he") }}
        pageSections={() => pageKids.filter((n) => n.type === "section" || n.type === "popup")}
        selectedSection={pageItemNode?.type === "section" ? pageItemNode : null}
        makeIds={makeIds}
        onUse={placeTemplate}
        kit={templateKit}
        onThemeApplied={(pageId) => {
          // Every page's draft may have changed: read them all again, and open the theme's first page afresh.
          qc.removeQueries({ queryKey: ["pages"] });
          navigate(`/studio/${encodeURIComponent(pageId)}?v=${Date.now().toString(36)}`);
        }}
      />
    </Shell>
    </TokensContext.Provider></StoreKitContext.Provider>
  );
}

function Shell({ children, busy = false }: { children: React.ReactNode; busy?: boolean }) {
  // While the editor is open the page under it doesn't answer a pull at its edge: on a phone a drag down on a bar
  // would reload the page (pull-to-refresh), and a sideways swipe would leave the editor.
  useEffect(() => {
    const root = document.documentElement;
    const was = root.style.overscrollBehavior;
    root.style.overscrollBehavior = "none";
    return () => { root.style.overscrollBehavior = was; };
  }, []);
  return (
    <div className="fixed inset-0 z-40 flex touch-manipulation flex-col bg-surface-950 text-white" dir={isRtl(adminLang()) ? "rtl" : "ltr"} data-testid="studio" data-busy={busy ? "1" : "0"}>
      {children}
    </div>
  );
}

/** What a layer row can do beside picking: lock it, hide it on the screen shown, rename it; the search's matches. */
type RowTools = {
  locked: Set<string>;
  chosen: string[];
  /** Rows the layers' search keeps (null = all). */
  match: Set<string> | null;
  hidden: (id: string) => boolean;
  onLock: (id: string) => void;
  onHide: (id: string) => void;
  onRename: (id: string, name: string) => void;
};

function Layers({ index, id, selected, hovered, sectionTypes, onPick, onHover, onDragStart, onDropOn, depth = 0, childrenOnly = false, tools, parts }: {
  index: ReturnType<typeof indexTree>;
  id: string;
  selected: string | null;
  hovered: string | null;
  sectionTypes: Map<string, string>;
  /** `add`: Shift was held (adds the element to the selection, or takes it out). */
  onPick: (id: string, add?: boolean) => void;
  onHover: (id: string | null) => void;
  /** Rows of the tree's own elements can be dragged onto another row (into it, or before it). */
  onDragStart?: (id: string) => void;
  onDropOn?: (id: string) => void;
  depth?: number;
  childrenOnly?: boolean;
  tools?: RowTools;
  parts?: (owner: string, depth: number) => React.ReactNode;
}) {
  const [naming, setNaming] = useState(false);
  const at = index.nodes.get(id);
  if (!at) return null;
  if (tools?.match && !tools.match.has(id)) return null;
  const pass = { index, selected, hovered, sectionTypes, onPick, onHover, onDragStart, onDropOn, tools, parts };
  if (childrenOnly) {
    return <>{at.children.map((c) => <Layers key={c} {...pass} id={c} depth={depth} />)}</>;
  }
  const n = at.node;
  const name = n.type === "page" ? typeLabel("page") : n.type === "cell" ? nodeTitle(index, id) : nodeName(n, n.type === "legacy" ? sectionTypes.get(String(n.props.sectionId)) : undefined);
  const free = isFree(n.type) && Boolean(onDragStart);
  const isLocked = Boolean(tools?.locked.has(id));
  const isHidden = Boolean(tools && isFree(n.type) && tools.hidden(id));
  const on = selected === id || Boolean(tools?.chosen.includes(id));
  return (
    <div
      onDragOver={onDropOn ? (e) => e.preventDefault() : undefined}
      onDrop={onDropOn ? (e) => {
        e.preventDefault();
        e.stopPropagation();
        onDropOn(id);
      } : undefined}
    >
      <div className={`group flex items-center rounded-md ${on ? "bg-accent-500/25 text-white" : hovered === id ? "bg-white/6 text-white" : "text-white/70 hover:bg-white/4"} ${isHidden ? "opacity-45" : ""}`}>
        {naming && tools ? (
          <input
            autoFocus defaultValue={n.name ?? ""} maxLength={60} aria-label={tr("اسم العنصر", "The element's name")}
            className="m-0.5 min-w-0 flex-1 rounded border border-accent-400/60 bg-surface-925 px-1.5 py-0.5 text-xs text-white"
            style={{ marginInlineStart: 6 + depth * 12 }}
            onBlur={(e) => {
              setNaming(false);
              if (e.target.value.trim() !== (n.name ?? "")) tools.onRename(id, e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") setNaming(false);
            }}
            data-testid="studio-layer-name"
          />
        ) : (
          <button
            type="button"
            draggable={free && !isLocked}
            onDragStart={free ? (e) => {
              e.stopPropagation();
              onDragStart!(id);
            } : undefined}
            onClick={(e) => onPick(id, e.shiftKey)}
            onDoubleClick={() => tools && isFree(n.type) && setNaming(true)}
            onMouseEnter={() => onHover(id)}
            onMouseLeave={() => onHover(null)}
            className="flex min-w-0 flex-1 items-center gap-1.5 truncate py-1 pe-1 text-start text-xs"
            style={{ paddingInlineStart: 8 + depth * 12 }}
            title={tools && isFree(n.type) ? tr("كبستين لتغيير الاسم", "Double-click to rename") : undefined}
            data-testid="studio-layer"
            data-node={id}
          >
            <span className="shrink-0 text-[10px] text-white/35">{n.type === "cell" ? name : typeLabel(n.type)}</span>
            <span className="truncate">{n.type === "page" || n.type === "cell" || name === typeLabel(n.type) ? "" : name}</span>
          </button>
        )}
        {tools && isFree(n.type) && !naming ? (
          <span className={`flex shrink-0 items-center pe-1 ${isLocked || isHidden ? "" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"}`}>
            <button type="button" className="h-5 w-5 rounded text-[11px] hover:bg-white/[0.1]" onClick={() => tools.onHide(id)} aria-pressed={isHidden} aria-label={isHidden ? tr("أظهره على هالشاشة", "Show it on this screen") : tr("خبّيه على هالشاشة", "Hide it on this screen")} title={isHidden ? tr("أظهره على هالشاشة", "Show it on this screen") : tr("خبّيه على هالشاشة", "Hide it on this screen")} data-testid="studio-layer-hide">{isHidden ? "◌" : "◉"}</button>
            {n.type !== "cell" ? <button type="button" className="h-5 w-5 rounded text-[11px] hover:bg-white/[0.1]" onClick={() => tools.onLock(id)} aria-pressed={isLocked} aria-label={isLocked ? tr("فك القفل", "Unlock") : tr("اقفل", "Lock")} title={isLocked ? tr("فك القفل", "Unlock") : tr("اقفل (ما بينختار بالكبس على الصفحة)", "Lock (not picked by clicks on the page)")} data-testid="studio-layer-lock">{isLocked ? "🔒" : "🔓"}</button> : null}
          </span>
        ) : null}
      </div>
      {at.children.map((c) => (
        <Layers key={c} {...pass} id={c} depth={depth + 1} />
      ))}
      {parts?.(id, depth + 1)}
    </div>
  );
}

/**
 * The changes made in this visit, newest first: a click goes back to just after that one
 * (undoing the newer ones); the ones undone can be done again up to the one clicked.
 */
function HistoryList({ done, undone, busy, onBack, onForward, onClose }: { done: string[]; undone: string[]; busy: boolean; onBack: (n: number) => void; onForward: (n: number) => void; onClose: () => void }) {
  return (
    <div className="absolute end-0 top-8 z-50 max-h-80 w-64 overflow-y-auto rounded-xl border border-white/[0.1] bg-surface-950 p-1 text-xs shadow-2xl" role="menu" data-testid="studio-history" onMouseLeave={onClose}>
      {undone.length ? (
        <>
          <div className="px-2 pb-1 pt-1.5 text-[10px] text-white/40">{tr("بترجع بالإعادة", "Can be redone")}</div>
          {undone.map((label, i) => (
            // The last one undone is first to come back.
            <button key={`u${i}`} type="button" role="menuitem" disabled={busy} className="block w-full truncate rounded-lg px-2 py-1 text-start text-white/40 line-through hover:bg-white/[0.06] disabled:opacity-40" onClick={() => onForward(undone.length - i)} data-testid="studio-history-redo">
              {label}
            </button>
          ))}
          <div className="my-1 border-t border-white/[0.08]" />
        </>
      ) : null}
      {[...done].reverse().map((label, i) => (
        <button key={`d${i}`} type="button" role="menuitem" disabled={busy || i === 0} className="block w-full truncate rounded-lg px-2 py-1 text-start text-white/80 hover:bg-white/6 disabled:cursor-default disabled:hover:bg-transparent" onClick={() => onBack(i)} title={i ? tr("رجوع لهون (بيتراجع عن اللي بعده)", "Back to here (undoes what came after)") : undefined} data-testid="studio-history-step">
          {i === 0 ? "● " : ""}{label}
        </button>
      ))}
      {!done.length ? <div className="px-2 py-1 text-white/40">{tr("لسا ما في تغييرات", "No changes yet")}</div> : null}
    </div>
  );
}

/** One named group of the editor's top bar: its buttons in a soft frame, its name shown on wide screens. */
function BarGroup({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-0.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-0.5" role="group" aria-label={label} title={label} data-bar-group={id}>
      <span className="hidden px-1.5 text-[9px] font-semibold uppercase tracking-wide text-white/35 min-[1600px]:inline" aria-hidden="true">{label}</span>
      {children}
    </div>
  );
}
