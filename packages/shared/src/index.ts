// API pública de @repo/shared (camada shared). Só reexporta, sem executar código.
export { cn } from './lib/cn'
export { useIsMobile } from './hooks/use-is-mobile'

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion/accordion'
export { Alert, AlertDescription, AlertTitle } from './ui/alert/alert'
export { alertVariants } from './ui/alert/alert-variants'
export {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './ui/alert-dialog/alert-dialog'
export { Avatar, AvatarFallback, AvatarImage } from './ui/avatar/avatar'
export { Badge } from './ui/badge/badge'
export { badgeVariants } from './ui/badge/badge-variants'
export {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from './ui/breadcrumb/breadcrumb'
export { Button } from './ui/button/button'
export { ButtonGroup } from './ui/button-group/button-group'
export type { ButtonOwnProps, ButtonProps } from './ui/button/button.models'
export { buttonVariants } from './ui/button/button-variants'
export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './ui/card/card'
export { Checkbox } from './ui/checkbox/checkbox'
export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog/dialog'
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './ui/dropdown-menu/dropdown-menu'
export {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
  ChartTooltip,
  ChartTooltipContent,
} from './ui/chart/chart'
export type { ChartConfig } from './ui/chart/chart'
export { Input } from './ui/input/input'
export { Kbd, KbdGroup } from './ui/kbd/kbd'
export { Label } from './ui/label/label'
export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from './ui/pagination/pagination'
export { Popover, PopoverContent, PopoverTrigger } from './ui/popover/popover'
export { Progress } from './ui/progress/progress'
export { RadioGroup, RadioGroupItem } from './ui/radio-group/radio-group'
export {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteContent,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteSeparator,
  AutocompleteStatus,
} from './ui/autocomplete/autocomplete'
export type {
  AutocompleteContentProps,
  AutocompleteInputProps,
  AutocompleteProps,
} from './ui/autocomplete/autocomplete'
export { Calendar } from './ui/calendar/calendar'
export type { CalendarProps } from './ui/calendar/calendar'
export { DatePicker } from './ui/date-picker/date-picker'
export { DateRangePicker } from './ui/date-range-picker/date-range-picker'
export type { DateRangePickerProps } from './ui/date-range-picker/date-range-picker'
export type { DatePickerProps } from './ui/date-picker/date-picker'
export { TimePicker } from './ui/time-picker/time-picker'
export type { TimePickerProps } from './ui/time-picker/time-picker'
export { PasswordInput } from './ui/password-input/password-input'
export type { PasswordInputProps } from './ui/password-input/password-input'
export { SearchInput } from './ui/search-input/search-input'
export type { SearchInputProps } from './ui/search-input/search-input'
export { searchContainerVariants } from './ui/search-input/search-input-variants'
export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select/select'
export { Separator } from './ui/separator/separator'
export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './ui/sheet/sheet'
export { Skeleton } from './ui/skeleton/skeleton'
export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from './ui/sidebar/sidebar'
export { Slider } from './ui/slider/slider'
export { Toaster } from './ui/sonner/sonner'
export { Switch } from './ui/switch/switch'
export { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from './ui/table/table'
export { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs/tabs'
export { Textarea } from './ui/textarea/textarea'
export { Toggle } from './ui/toggle/toggle'
export { ToggleGroup } from './ui/toggle-group/toggle-group'
export { toggleVariants } from './ui/toggle/toggle-variants'
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip/tooltip'
