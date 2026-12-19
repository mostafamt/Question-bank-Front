import CollectionsIcon from "@mui/icons-material/Collections";
import PsychologyIcon from "@mui/icons-material/Psychology";
import AutoStoriesIcon from "@mui/icons-material/AutoStories";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import FormatListNumberedIcon from "@mui/icons-material/FormatListNumbered";
import LibraryBooksIcon from "@mui/icons-material/LibraryBooks";
import TouchAppIcon from "@mui/icons-material/TouchApp";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import ContentCopyIcon from "@mui/icons-material/ContentCopy"; // fallback
import BookmarkIcon from "@mui/icons-material/Bookmark";
import StarIcon from "@mui/icons-material/Star";
import LightbulbIcon from "@mui/icons-material/Lightbulb";
import SchoolIcon from "@mui/icons-material/School";
import QuizIcon from "@mui/icons-material/Quiz";
import ScienceIcon from "@mui/icons-material/Science";
import CalculateIcon from "@mui/icons-material/Calculate";
import TranslateIcon from "@mui/icons-material/Translate";
import PublicIcon from "@mui/icons-material/Public";
import PaletteIcon from "@mui/icons-material/Palette";
import MusicNoteIcon from "@mui/icons-material/MusicNote";
import ExtensionIcon from "@mui/icons-material/Extension";
import TabIcon from "@mui/icons-material/Tab";

/**
 * Icons an author can pick for a custom tab. The key is what the custom tabs
 * API stores, so keys must never be renamed. Labels: `icon<Key>` in
 * utils/customTabs.i18n.js.
 */
export const CUSTOM_TAB_ICONS = {
  Bookmark: { Icon: BookmarkIcon },
  Star: { Icon: StarIcon },
  Lightbulb: { Icon: LightbulbIcon },
  School: { Icon: SchoolIcon },
  Quiz: { Icon: QuizIcon },
  Science: { Icon: ScienceIcon },
  Calculate: { Icon: CalculateIcon },
  Translate: { Icon: TranslateIcon },
  Public: { Icon: PublicIcon },
  Palette: { Icon: PaletteIcon },
  MusicNote: { Icon: MusicNoteIcon },
  Extension: { Icon: ExtensionIcon },
};

export const DEFAULT_CUSTOM_TAB_ICON = "Bookmark";

/**
 * Maps column IDs to their corresponding MUI icons
 * @param {string} id - The column/tab id
 * @param {string} [iconKey] - Custom tab icon key (CUSTOM_TAB_ICONS)
 * @returns {React.Component} The corresponding MUI icon component
 */
export const getColumnIcon = (id, iconKey) => {
  const iconMap = {
    thumbnails: CollectionsIcon,
    recalls: PsychologyIcon,
    "micro-learning": AutoStoriesIcon,
    "enriching-content": AutoAwesomeIcon,
    "table-of-contents": FormatListNumberedIcon,
    "glossary-keywords": LibraryBooksIcon,
    "illustrative-interactions": TouchAppIcon,
    "check-yourself-left": AssignmentTurnedInIcon,
    "check-yourself-right": AssignmentTurnedInIcon,
    "block-authoring": ContentCopyIcon,
    "composite-blocks": ContentCopyIcon,
    "exercise-left": ContentCopyIcon,
    "exercise-right": ContentCopyIcon,
    "special-tabs": TabIcon,
  };

  // Built-in icon, then custom tab icon, then the fallback
  return iconMap[id] || CUSTOM_TAB_ICONS[iconKey]?.Icon || ContentCopyIcon;
};
