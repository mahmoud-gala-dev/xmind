/* debug.js — بتفتح دوال ومتغيرات البرنامج على window (للاختبارات والكونسول) */
import { RT } from './runtime.js';
import { S } from './state.js';
import * as m_js_actions_js from './actions.js';
import * as m_js_arrows_js from './arrows.js';
import * as m_js_backup_js from './backup.js';
import * as m_js_boot_js from './boot.js';
import * as m_js_brainstorm_app_js from './brainstorm/app.js';
import * as m_js_brainstorm_commands_js from './brainstorm/commands.js';
import * as m_js_brainstorm_core_js from './brainstorm/core.js';
import * as m_js_brainstorm_draw_js from './brainstorm/draw.js';
import * as m_js_brainstorm_generate_js from './brainstorm/generate.js';
import * as m_js_brainstorm_merge_js from './brainstorm/merge.js';
import * as m_js_brainstorm_organize_js from './brainstorm/organize.js';
import * as m_js_brainstorm_outline_js from './brainstorm/outline.js';
import * as m_js_brainstorm_present_js from './brainstorm/present.js';
import * as m_js_brainstorm_quick_add_js from './brainstorm/quick-add.js';
import * as m_js_brainstorm_search_js from './brainstorm/search.js';
import * as m_js_brainstorm_timer_js from './brainstorm/timer.js';
import * as m_js_brainstorm_ui_js from './brainstorm/ui.js';
import * as m_js_demo_js from './demo.js';
import * as m_js_editor_lists_js from './editor/lists.js';
import * as m_js_editor_targets_js from './editor/targets.js';
import * as m_js_editor_text_js from './editor/text.js';
import * as m_js_elements_js from './elements.js';
import * as m_js_export_markdown_js from './export/markdown.js';
import * as m_js_export_png_js from './export/png.js';
import * as m_js_export_print_js from './export/print.js';
import * as m_js_export_report_js from './export/report.js';
import * as m_js_extras_tables_js from './extras/tables.js';
import * as m_js_extras_zoom_js from './extras/zoom.js';
import * as m_js_geometry_js from './geometry.js';
import * as m_js_history_js from './history.js';
import * as m_js_hit_js from './hit.js';
import * as m_js_import_explainer_js from './import/explainer.js';
import * as m_js_import_json_js from './import/json.js';
import * as m_js_import_prompt_js from './import/prompt.js';
import * as m_js_interact_input_js from './interact/input.js';
import * as m_js_interact_pointer_js from './interact/pointer.js';
import * as m_js_interact_transform_js from './interact/transform.js';
import * as m_js_nodes_js from './nodes.js';
import * as m_js_projects_browser_js from './projects/browser.js';
import * as m_js_projects_store_js from './projects/store.js';
import * as m_js_projects_templates_js from './projects/templates.js';
import * as m_js_projects_wire_js from './projects/wire.js';
import * as m_js_pwa_js from './pwa.js';
import * as m_js_render_canvas_js from './render/canvas.js';
import * as m_js_render_elements_js from './render/elements.js';
import * as m_js_render_overlay_js from './render/overlay.js';
import * as m_js_render_sketch_js from './render/sketch.js';
import * as m_js_selection_js from './selection.js';
import * as m_js_shapes_js from './shapes.js';
import * as m_js_share_js from './share.js';
import * as m_js_shortcuts_js from './shortcuts.js';
import * as m_js_state_js from './state.js';
import * as m_js_storage_js from './storage.js';
import * as m_js_templates_js from './templates.js';
import * as m_js_text_layout_js from './text-layout.js';
import * as m_js_ui_context_menu_js from './ui/context-menu.js';
import * as m_js_ui_modals_js from './ui/modals.js';
import * as m_js_ui_panels_js from './ui/panels.js';
import * as m_js_ui_save_chip_js from './ui/save-chip.js';
import * as m_js_ui_start_screen_js from './ui/start-screen.js';
import * as m_js_ui_theme_js from './ui/theme.js';
import * as m_js_ui_toolbar_js from './ui/toolbar.js';
import * as m_js_ui_wire_bm_js from './ui/wire-bm.js';
import * as m_js_ui_wire_js from './ui/wire.js';
import * as m_js_ui_zoom_js from './ui/zoom.js';
import * as m_js_voting_js from './voting.js';

const RESERVED = new Set(["name","status","length","top","parent","self","location","history","screen","origin","event","close","open","print","stop","focus","blur","alert","confirm","prompt","frames","closed","opener","navigator","document","window","globalThis","undefined","NaN","Infinity","eval","Function"]);
const spaces = [m_js_actions_js, m_js_arrows_js, m_js_backup_js, m_js_boot_js, m_js_brainstorm_app_js, m_js_brainstorm_commands_js, m_js_brainstorm_core_js, m_js_brainstorm_draw_js, m_js_brainstorm_generate_js, m_js_brainstorm_merge_js, m_js_brainstorm_organize_js, m_js_brainstorm_outline_js, m_js_brainstorm_present_js, m_js_brainstorm_quick_add_js, m_js_brainstorm_search_js, m_js_brainstorm_timer_js, m_js_brainstorm_ui_js, m_js_demo_js, m_js_editor_lists_js, m_js_editor_targets_js, m_js_editor_text_js, m_js_elements_js, m_js_export_markdown_js, m_js_export_png_js, m_js_export_print_js, m_js_export_report_js, m_js_extras_tables_js, m_js_extras_zoom_js, m_js_geometry_js, m_js_history_js, m_js_hit_js, m_js_import_explainer_js, m_js_import_json_js, m_js_import_prompt_js, m_js_interact_input_js, m_js_interact_pointer_js, m_js_interact_transform_js, m_js_nodes_js, m_js_projects_browser_js, m_js_projects_store_js, m_js_projects_templates_js, m_js_projects_wire_js, m_js_pwa_js, m_js_render_canvas_js, m_js_render_elements_js, m_js_render_overlay_js, m_js_render_sketch_js, m_js_selection_js, m_js_shapes_js, m_js_share_js, m_js_shortcuts_js, m_js_state_js, m_js_storage_js, m_js_templates_js, m_js_text_layout_js, m_js_ui_context_menu_js, m_js_ui_modals_js, m_js_ui_panels_js, m_js_ui_save_chip_js, m_js_ui_start_screen_js, m_js_ui_theme_js, m_js_ui_toolbar_js, m_js_ui_wire_bm_js, m_js_ui_wire_js, m_js_ui_zoom_js, m_js_voting_js];
for (const ns of spaces) {
  for (const k of Object.keys(ns)) {
    if (RESERVED.has(k)) continue;
    try {
      // live binding: a module may reassign its own let/var (PROJECTS, S.elements ...)
      Object.defineProperty(window, k, { get: () => ns[k], configurable: true });
    } catch (e) { /* ignore */ }
  }
}
window.RT = RT;
/* قيم RT المشتركة تظهر على window للكونسول والاختبارات (من غير ما نلمس خصائص المتصفح) */
for (const k of Object.keys(RT)) {
  if (k in window) continue;
  try { Object.defineProperty(window, k, { get: () => RT[k], configurable: true }); } catch (e) { /* ignore */ }
}
window.XMind = { RT, S, History: m_js_history_js.History, BM: m_js_brainstorm_core_js.BM };
