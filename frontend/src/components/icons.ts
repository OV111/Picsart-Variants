/**
 * App icon set — Phosphor (https://phosphoricons.com).
 * Components import icons from here, never from the library directly,
 * so the whole set can be swapped in one place.
 *
 * Usage: size with Tailwind (`className="size-5"`); `weight="fill"` for active states.
 */
export type { Icon as AppIcon, IconWeight } from '@phosphor-icons/react';
export {
  ArrowClockwiseIcon as Refresh,
  StopIcon as Stop,
  WarningCircleIcon as Warning,
  PaletteIcon as Palette,
  UsersThreeIcon as Characters,
  ScissorsIcon as Scissors,
  CubeIcon as Model,
  LockSimpleIcon as Lock,
  ArrowsLeftRightIcon as ArrowsLeftRight,
  CaretLeftIcon as ChevronLeft,
  CheckIcon as Check,
  DownloadSimpleIcon as Download,
  PauseIcon as Pause,
  PlayIcon as Play,
  ShuffleIcon as Shuffle,
  TagIcon as Tag,
  TShirtIcon as TShirt,
  ArrowSquareOutIcon as ExternalLink,
  CaretRightIcon as ChevronRight,
  GearIcon as Settings,
  GlobeIcon as Globe,
  InfoIcon as Info,
  KeyboardIcon as Keyboard,
  LinkIcon as Link,
  PlusCircleIcon as PlusCircle,
  ShieldCheckIcon as Shield,
  SignOutIcon as SignOut,
  CaretDownIcon as ChevronDown,
  CircleNotchIcon as Spinner,
  ClockCounterClockwiseIcon as History,
  CoinsIcon as Coins,
  CompassIcon as Compass,
  CrownSimpleIcon as Crown,
  DiceFiveIcon as Dice,
  FolderSimpleIcon as Folder,
  ImageIcon as Image,
  ImageSquareIcon as ImageAdd,
  MagicWandIcon as Wand,
  MagnifyingGlassIcon as Search,
  PlusIcon as Plus,
  SlidersHorizontalIcon as Sliders,
  SparkleIcon as Sparkle,
  SquaresFourIcon as Grid,
  SwapIcon as Swap,
  SwatchesIcon as Library,
  TrashIcon as Trash,
  UploadSimpleIcon as Upload,
  UserIcon as User,
  VideoIcon as VideoPlay,
  XIcon as Close,
} from '@phosphor-icons/react';

// Custom: rounded sidebar toggle (Phosphor's version has square corners).
export { SidebarToggleIcon as PanelLeft } from './SidebarToggleIcon';

// Custom mode icons for the Motion transfer / Object swap tabs.
export { MotionTransferIcon as MotionTransfer, ObjectSwapIcon as ObjectSwap } from './ModeIcons';
