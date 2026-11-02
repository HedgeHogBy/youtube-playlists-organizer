# Components

React UI components organized by feature domain.

## UI Framework

This project uses **shadcn/ui** — a collection of accessible, customizable components built on Radix UI primitives and styled with Tailwind CSS.

### Available shadcn/ui Components

Located in `src/components/ui/`:

| Component      | Purpose                                                                             |
| -------------- | ----------------------------------------------------------------------------------- |
| `Button`       | Styled button with variants (default, destructive, outline, secondary, ghost, link) |
| `Input`        | Text input with validation states                                                   |
| `Card`         | Container with header, content, footer sections                                     |
| `Dialog`       | Accessible modal dialog                                                             |
| `Progress`     | Linear progress indicator                                                           |
| `ScrollArea`   | Custom scrollable container                                                         |
| `DropdownMenu` | Accessible dropdown menu                                                            |
| `Label`        | Form label component                                                                |
| `Separator`    | Visual divider                                                                      |
| `Badge`        | Status badges with variants                                                         |
| `Skeleton`     | Loading placeholder                                                                 |
| `Tooltip`      | Hover tooltips                                                                      |
| `Modal`        | Simplified modal dialog wrapper with title, description, and footer                 |
| `ConfirmModal` | Confirmation dialog with confirm/cancel actions                                     |
| `VirtualList`  | Virtualized list for efficiently rendering large lists (>100 items)                 |
| `VirtualGrid`  | Virtualized grid for efficiently rendering large grids (>100 items)                 |

### Usage

```tsx
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui';

// Or import individually
import { Button } from '@/components/ui/Button';
```

### Adding New shadcn/ui Components

```bash
npx shadcn@latest add [component-name]
```

## Feature Components

### Auth Components

| Component       | Description                                               | Requirements |
| --------------- | --------------------------------------------------------- | ------------ |
| `ConnectButton` | YouTube OAuth connection button with loading/error states | 1.1, 1.7     |
| `UserMenu`      | User profile dropdown with disconnect option              | 1.5, 1.6     |

#### ConnectButton

Initiates YouTube OAuth 2.0 authorization flow with CSRF protection.

```tsx
import { ConnectButton } from '@/components/auth/ConnectButton';

// Basic usage
<ConnectButton />

// With callbacks
<ConnectButton
  onConnectStart={() => console.log('Starting...')}
  onConnectSuccess={() => console.log('Redirecting...')}
  onConnectError={(error) => console.error(error)}
/>

// Customization
<ConnectButton
  buttonText="Sign in with YouTube"
  size="lg"
  showIcon={false}
/>
```

Props:

- `buttonText?: string` - Custom button text (default: "Connect with YouTube")
- `size?: 'default' | 'sm' | 'lg'` - Button size variant
- `showIcon?: boolean` - Show YouTube icon (default: true)
- `onConnectStart?: () => void` - Called when connection starts
- `onConnectSuccess?: () => void` - Called before redirect to YouTube
- `onConnectError?: (error: string) => void` - Called on connection failure
- `className?: string` - Additional CSS classes

#### UserMenu

Displays user profile picture and channel name with a dropdown menu for account actions.

```tsx
import { UserMenu } from '@/components/auth/UserMenu';

// Basic usage (reads user from Zustand store)
<UserMenu />

// With callbacks
<UserMenu
  onDisconnectStart={() => console.log('Disconnecting...')}
  onDisconnectSuccess={() => console.log('Disconnected!')}
  onDisconnectError={(error) => console.error(error)}
/>
```

Props:

- `onDisconnectStart?: () => void` - Called when disconnect starts
- `onDisconnectSuccess?: () => void` - Called after successful disconnect
- `onDisconnectError?: (error: string) => void` - Called on disconnect failure
- `className?: string` - Additional CSS classes

Features:

- Displays user's YouTube profile picture and channel name
- Dropdown menu with "Disconnect Account" option
- Calls `/api/auth/disconnect` to revoke OAuth tokens
- Clears local state and redirects to landing page on success
- Shows error messages in dropdown on failure
- Fallback avatar with user initial if profile picture fails to load

### Playlist Components

| Component      | Description                                                   | Requirements  |
| -------------- | ------------------------------------------------------------- | ------------- |
| `PlaylistCard` | Individual playlist display with thumbnail, title, count      | 2.2, 2.3, 2.4 |
| `PlaylistGrid` | Responsive grid layout for playlists                          | 2.2, 2.3, 2.4 |
| `VideoPreview` | Video preview grid with thumbnails, titles, duration overlays | 2.7, 2.10     |

#### PlaylistCard

Displays a single playlist with thumbnail, title, video count, and last updated timestamp.

```tsx
import { PlaylistCard } from '@/components/playlist/PlaylistCard';

// Basic usage
<PlaylistCard playlist={playlist} />

// With selection
<PlaylistCard
  playlist={playlist}
  isSelected={selectedId === playlist.id}
  onSelect={(p) => setSelectedId(p.id)}
/>
```

Props:

- `playlist: Playlist` - The playlist data to display
- `isSelected?: boolean` - Whether this playlist is currently selected
- `onSelect?: (playlist: Playlist) => void` - Callback when playlist is clicked
- `className?: string` - Additional CSS classes

Features:

- Displays thumbnail, title, video count, and relative last updated time
- Watch Later playlists have distinctive amber styling and badge
- Selected state shows ring indicator and checkmark
- Keyboard accessible (Enter/Space to select)
- Responsive image loading with Next.js Image

#### PlaylistGrid

Displays playlists in a responsive grid layout with loading and empty states.

```tsx
import { PlaylistGrid } from '@/components/playlist/PlaylistGrid';

// Basic usage
<PlaylistGrid playlists={playlists} />

// With selection and loading
<PlaylistGrid
  playlists={playlists}
  selectedPlaylistId={selectedId}
  onSelectPlaylist={(p) => setSelectedId(p.id)}
  isLoading={isLoading}
  skeletonCount={8}
/>
```

Props:

- `playlists: Playlist[]` - Array of playlists to display
- `selectedPlaylistId?: string | null` - ID of the currently selected playlist
- `onSelectPlaylist?: (playlist: Playlist) => void` - Callback when a playlist is selected
- `isLoading?: boolean` - Whether playlists are loading
- `skeletonCount?: number` - Number of skeleton items to show when loading (default: 6)
- `className?: string` - Additional CSS classes

Features:

- Responsive grid: 1 column on mobile, 2 on sm, 3 on lg, 4 on xl
- Watch Later playlist is always sorted first
- Remaining playlists sorted by most recently updated
- Loading state with skeleton cards
- Empty state with helpful message

#### VideoPreview

Displays videos in a responsive grid layout with virtual scrolling for large lists.

```tsx
import { VideoPreview } from '@/components/playlist/VideoPreview';

// Basic usage
<VideoPreview videos={videos} />

// With click handling and custom height
<VideoPreview
  videos={videos}
  containerHeight={800}
  columns={4}
  onVideoClick={(video) => console.log('Clicked:', video.title)}
/>

// Loading state
<VideoPreview
  videos={[]}
  isLoading={true}
  skeletonCount={12}
/>
```

Props:

- `videos: Video[]` - Array of videos to display
- `containerHeight?: number` - Height of the container in pixels (default: 600)
- `columns?: number` - Number of columns in the grid (default: 4)
- `isLoading?: boolean` - Whether videos are loading
- `skeletonCount?: number` - Number of skeleton items to show when loading (default: 12)
- `onVideoClick?: (video: Video) => void` - Callback when a video is clicked
- `className?: string` - Additional CSS classes

Features:

- Displays thumbnail, title, channel name, and duration overlay
- Virtual scrolling for lists with more than 100 videos (Requirement 2.10)
- Duration formatted from ISO 8601 (e.g., "PT1H23M45S" → "1:23:45")
- Responsive grid: 1 column on mobile, 2 on sm, 3 on lg, 4 on xl
- Loading state with skeleton cards
- Empty state with helpful message
- Keyboard accessible (Enter/Space to click)

### Category Components

| Component         | Description                                                 | Requirements |
| ----------------- | ----------------------------------------------------------- | ------------ |
| `CategoryCard`    | Individual category display with video thumbnails and count | 6.1          |
| `CategoryEditor`  | Category editing: rename, merge, split                      | 6.2          |
| `CategoryList`    | Grid layout for category suggestions                        | 6.1          |
| `VideoAssignment` | Drag-and-drop video reassignment between categories         | 6.3, 6.4     |

#### CategoryCard

Displays a single category with assigned videos, video count, and confidence indicator.

```tsx
import { CategoryCard } from '@/components/category/CategoryCard';

// Basic usage
<CategoryCard category={category} videos={videosInCategory} />

// With selection
<CategoryCard
  category={category}
  videos={videosInCategory}
  isSelected={selectedId === category.id}
  onSelect={(cat) => setSelectedId(cat.id)}
/>
```

Props:

- `category: CategorySuggestion` - The category data to display
- `videos: Video[]` - Videos assigned to this category
- `isSelected?: boolean` - Whether this category is currently selected
- `onSelect?: (category: CategorySuggestion) => void` - Callback when category is clicked
- `className?: string` - Additional CSS classes

Features:

- 2x2 thumbnail grid preview of assigned videos
- Video count overlay and badge
- Confidence percentage indicator (color-coded: green/yellow/red)
- "Existing Playlist" badge when category matches an existing YouTube playlist
- Selected state with ring indicator and checkmark
- Keyboard accessible (Enter/Space to select)

#### CategoryEditor

Provides UI for editing categories: renaming, merging, and splitting.

```tsx
import { CategoryEditor } from '@/components/category/CategoryEditor';

// Basic usage
<CategoryEditor
  categories={categories}
  videos={allVideos}
  onRenameCategory={(categoryId, newName) => {
    // Handle category rename
  }}
  onMergeCategories={(sourceId, targetId) => {
    // Handle category merge
  }}
  onSplitCategory={(categoryId, newCategoryName, videoIds) => {
    // Handle category split
  }}
/>;
```

Props:

- `categories: CategorySuggestion[]` - Array of categories available for editing
- `videos: Video[]` - All videos (used to resolve video IDs to Video objects)
- `onRenameCategory?: (categoryId: string, newName: string) => void` - Callback when a category is renamed
- `onMergeCategories?: (sourceId: string, targetId: string) => void` - Callback when categories are merged
- `onSplitCategory?: (categoryId: string, newCategoryName: string, videoIds: string[]) => void` - Callback when a category is split
- `className?: string` - Additional CSS classes

Features:

- Category renaming with inline dialog (Requirement 6.2)
- Category merging: select source and target categories to combine (Requirement 6.2)
- Category splitting: select videos to move to a new category (Requirement 6.2)
- Edit action buttons for each category (rename, merge, split)
- Merge disabled when only one category exists
- Split disabled when category has only one video
- Dialog-based editing with cancel/confirm actions
- Video selection with checkboxes for split operation

#### CategoryList

Displays categories in a responsive grid layout with loading and empty states.

```tsx
import { CategoryList } from '@/components/category/CategoryList';

// Basic usage
<CategoryList categories={categories} videos={allVideos} />

// With selection and loading
<CategoryList
  categories={categories}
  videos={allVideos}
  selectedCategoryId={selectedId}
  onSelectCategory={(cat) => setSelectedId(cat.id)}
  isLoading={isLoading}
/>
```

Props:

- `categories: CategorySuggestion[]` - Array of categories to display
- `videos: Video[]` - All videos (used to resolve video IDs)
- `selectedCategoryId?: string | null` - ID of the currently selected category
- `onSelectCategory?: (category: CategorySuggestion) => void` - Callback when a category is selected
- `isLoading?: boolean` - Whether categories are loading
- `skeletonCount?: number` - Number of skeleton items to show when loading (default: 6)
- `className?: string` - Additional CSS classes

Features:

- Responsive grid: 1 column on mobile, 2 on sm, 3 on lg
- Categories with matching playlists sorted first
- Remaining categories sorted by video count (descending)
- Header showing total category and video counts
- Loading state with skeleton cards
- Empty state with helpful message

#### VideoAssignment

Enables drag-and-drop video reassignment between categories with video removal capability.

```tsx
import { VideoAssignment } from '@/components/category/VideoAssignment';

// Basic usage
<VideoAssignment
  categories={categories}
  videos={allVideos}
  onMoveVideo={(videoId, fromCategoryId, toCategoryId) => {
    // Handle video move
  }}
  onRemoveVideo={(videoId, categoryId) => {
    // Handle video removal
  }}
/>;
```

Props:

- `categories: CategorySuggestion[]` - Array of categories with assigned videos
- `videos: Video[]` - All videos (used to resolve video IDs to Video objects)
- `onMoveVideo?: (videoId: string, fromCategoryId: string, toCategoryId: string) => void` - Callback when a video is moved between categories
- `onRemoveVideo?: (videoId: string, categoryId: string) => void` - Callback when a video is removed from categorization
- `className?: string` - Additional CSS classes

Features:

- Drag-and-drop video reassignment between categories (Requirement 6.3)
- Video removal from categorization with remove button (Requirement 6.4)
- Collapsible category sections with expand/collapse all buttons
- First 3 categories expanded by default
- Visual feedback during drag operations (drop zones highlight)
- Video cards show thumbnail, title, channel name, and duration
- Confidence percentage and "Existing Playlist" badges on categories
- Summary showing total categories and videos assigned
- Empty state for categories with no videos
- Keyboard accessible

### Progress Components

| Component               | Description                                                   | Requirements  |
| ----------------------- | ------------------------------------------------------------- | ------------- |
| `ProgressBar`           | Linear progress bar with label, percentage, and item tracking | 8.1, 9.2      |
| `MultiStepProgress`     | Multi-step progress indicator with step labels                | 8.1, 9.2      |
| `StatusIndicator`       | Status display with dot, badge, and operation status variants | 8.1, 8.2, 9.2 |
| `ExecutionResumePrompt` | Resume execution UI with progress display                     | 11.6          |
| `ExecutionResumeBanner` | Compact banner for resuming execution                         | 11.6          |

#### ExecutionResumePrompt

Displays a detailed prompt to resume a paused or in-progress execution, showing progress from the last successful operation.

```tsx
import { ExecutionResumePrompt } from '@/components/progress/ExecutionResumePrompt';

// Basic usage
<ExecutionResumePrompt
  executionState={executionState}
  onResume={() => handleResume()}
/>

// With start over option
<ExecutionResumePrompt
  executionState={executionState}
  onResume={handleResume}
  onStartOver={handleStartOver}
/>

// With loading state
<ExecutionResumePrompt
  executionState={executionState}
  onResume={handleResume}
  onStartOver={handleStartOver}
  isResuming={isResuming}
/>
```

Props:

- `executionState: ExecutionState` - The execution state to display
- `onResume: () => void` - Callback when user clicks Resume
- `onStartOver?: () => void` - Optional callback when user clicks Start Over
- `isResuming?: boolean` - Whether the resume action is currently loading
- `className?: string` - Additional CSS classes

Features:

- Shows overall progress with percentage and operation counts (Requirement 11.6)
- Displays completed and remaining operations in a grid
- Shows last successful operation with timestamp
- Shows next pending operation preview
- Status badge (Paused or In Progress)
- Resume and optional Start Over buttons
- Loading state with disabled buttons and "Resuming..." text
- Amber/yellow color scheme to indicate attention needed
- Accessible with proper aria-labels

#### ExecutionResumeBanner

Compact banner version of the resume prompt for inline display.

```tsx
import { ExecutionResumeBanner } from '@/components/progress/ExecutionResumeBanner';

// Basic usage
<ExecutionResumeBanner
  executionState={executionState}
  onResume={() => handleResume()}
/>

// With dismiss option
<ExecutionResumeBanner
  executionState={executionState}
  onResume={handleResume}
  onDismiss={handleDismiss}
/>

// With loading state
<ExecutionResumeBanner
  executionState={executionState}
  onResume={handleResume}
  onDismiss={handleDismiss}
  isResuming={isResuming}
/>
```

Props:

- `executionState: ExecutionState` - The execution state to display
- `onResume: () => void` - Callback when user clicks Resume
- `onDismiss?: () => void` - Optional callback when user clicks Dismiss
- `isResuming?: boolean` - Whether the resume action is currently loading
- `className?: string` - Additional CSS classes

Features:

- Compact single-line layout with progress bar
- Shows operation count (e.g., "2 of 4 operations completed")
- Status badge (Paused or In Progress)
- Resume and optional Dismiss buttons
- Loading state with disabled buttons
- Amber/yellow color scheme
- Accessible with proper aria-labels

Usage Pattern:

```tsx
import { ExecutionResumePrompt } from '@/components/progress';
import { getExecutionState, resumeExecution } from '@/lib/execution';
import { useAppStore } from '@/store/useAppStore';

const ExecutePage = () => {
  const [isResuming, setIsResuming] = useState(false);
  const executionState = useAppStore((state) => state.executionState);
  const categories = useAppStore((state) => state.categories);
  const setExecutionState = useAppStore((state) => state.setExecutionState);

  // Check for resumable execution on mount
  useEffect(() => {
    const savedState = getExecutionState();
    if (savedState && canResumeExecution(savedState)) {
      setExecutionState(savedState);
    }
  }, []);

  const handleResume = async () => {
    if (!executionState) return;

    setIsResuming(true);
    try {
      const result = await resumeExecution(
        executionState,
        accessToken,
        categories,
        {
          onProgress: (completed, total, operation) => {
            // Update progress UI
          },
        },
      );

      if (result.success) {
        // Show success message
      }
    } catch (error) {
      // Handle error
    } finally {
      setIsResuming(false);
    }
  };

  const handleStartOver = () => {
    clearExecutionState();
    setExecutionState(null);
    // Reset to beginning of execution flow
  };

  return (
    <>
      {executionState && canResumeExecution(executionState) && (
        <ExecutionResumePrompt
          executionState={executionState}
          onResume={handleResume}
          onStartOver={handleStartOver}
          isResuming={isResuming}
        />
      )}
      {/* Rest of execute page */}
    </>
  );
};
```

### Backup Components

| Component                  | Description                                             | Requirements |
| -------------------------- | ------------------------------------------------------- | ------------ |
| `SnapshotDownload`         | Download playlist backup as JSON file                   | 11.2         |
| `SnapshotImport`           | Import backup file with validation                      | 11.7, 11.8   |
| `RestorePreview`           | Preview videos to restore with validation status        | 11.8         |
| `BackupConfirmationDialog` | Confirm backup exists before source removal             | 11.3         |
| `CachedAnalysisPrompt`     | Show option to restore cached analysis with age display | 11.5, 11.9   |

#### SnapshotDownload

Provides a button to download a playlist snapshot as a JSON file.

```tsx
import { SnapshotDownload } from '@/components/backup/SnapshotDownload';

// Basic usage with snapshot from store
const snapshot = useAppStore((state) => state.currentSnapshot);
<SnapshotDownload snapshot={snapshot} />

// With callbacks
<SnapshotDownload
  snapshot={snapshot}
  onDownloadStart={() => console.log('Starting download...')}
  onDownloadComplete={() => console.log('Download complete!')}
  onDownloadError={(error) => console.error('Download failed:', error)}
/>

// Custom filename and styling
<SnapshotDownload
  snapshot={snapshot}
  filename="my-custom-backup"
  variant="default"
  size="lg"
>
  Save Backup
</SnapshotDownload>
```

Props:

- `snapshot: PlaylistSnapshot | null` - The snapshot to download
- `filename?: string` - Custom filename without extension (default: auto-generated from playlist title and date)
- `onDownloadStart?: () => void` - Called when download starts
- `onDownloadComplete?: () => void` - Called when download completes
- `onDownloadError?: (error: Error) => void` - Called when download fails
- `variant?: 'default' | 'outline' | 'secondary' | 'ghost'` - Button variant (default: 'outline')
- `size?: 'default' | 'sm' | 'lg'` - Button size
- `disabled?: boolean` - Whether the button is disabled
- `className?: string` - Additional CSS classes
- `children?: React.ReactNode` - Custom button text

Features:

- Downloads snapshot as formatted JSON file
- Auto-generates filename from playlist title and date (e.g., "my-playlist_backup_2024-01-15.json")
- Sanitizes playlist title for safe filenames
- Shows loading state during download
- Disabled when no snapshot is available
- Accessible with proper aria-label

Hook:

```tsx
import { useSnapshotDownload } from '@/components/backup/SnapshotDownload';

const { download, isDownloading, error, clearError } = useSnapshotDownload();

// Programmatic download
const handleDownload = () => {
  const success = download(snapshot, 'custom-filename');
  if (success) {
    console.log('Downloaded!');
  }
};
```

#### SnapshotImport

Provides a file upload interface for importing playlist snapshots from JSON files.

```tsx
import { SnapshotImport } from '@/components/backup/SnapshotImport';

// Basic usage
<SnapshotImport
  onImport={(snapshot) => {
    console.log('Imported snapshot:', snapshot.playlistTitle);
    // Handle the imported snapshot
  }}
/>

// With callbacks
<SnapshotImport
  onImport={(snapshot) => handleImport(snapshot)}
  onImportStart={() => console.log('Starting import...')}
  onValidationError={(errors) => console.error('Validation failed:', errors)}
/>

// Custom styling
<SnapshotImport
  onImport={handleImport}
  className="max-w-md"
>
  Choose Backup File
</SnapshotImport>
```

Props:

- `onImport: (snapshot: PlaylistSnapshot) => void` - Called when a valid snapshot is imported
- `onValidationError?: (errors: string[]) => void` - Called when validation fails
- `onImportStart?: () => void` - Called when import starts (file selected)
- `disabled?: boolean` - Whether the component is disabled
- `className?: string` - Additional CSS classes
- `children?: React.ReactNode` - Custom button text
- `accept?: string` - Accept attribute for file input (default: '.json,application/json')

Features:

- Drag-and-drop file upload zone
- Click to select file button
- Validates JSON format and snapshot structure (Requirement 11.8)
- Displays validation errors with dismiss option
- Shows up to 5 errors with count of additional errors
- Visual feedback during drag over
- Rejects non-JSON files with error message
- Loading state during file processing
- Accessible with proper aria-labels

Hook:

```tsx
import { useSnapshotImport } from '@/components/backup/SnapshotImport';

const {
  state,
  importFromFile,
  importFromString,
  reset,
  isLoading,
  hasError,
  isSuccess,
} = useSnapshotImport();

// Import from file
const handleFileSelect = async (file: File) => {
  const { snapshot, validation } = await importFromFile(file);
  if (snapshot) {
    console.log('Imported:', snapshot.playlistTitle);
  }
};

// Import from string (e.g., from clipboard)
const handlePaste = (jsonString: string) => {
  const { snapshot, validation } = importFromString(jsonString);
  if (snapshot) {
    console.log('Imported:', snapshot.playlistTitle);
  }
};
```

#### RestorePreview

Displays a preview of videos to be restored from a snapshot with validation status.

```tsx
import { RestorePreview } from '@/components/backup/RestorePreview';

// Basic usage
<RestorePreview
  snapshot={snapshot}
  onConfirm={(snapshot) => handleRestore(snapshot)}
  onCancel={() => setSnapshot(null)}
/>

// With restore in progress
<RestorePreview
  snapshot={snapshot}
  onConfirm={handleRestore}
  onCancel={handleCancel}
  isRestoring={isRestoring}
/>

// Custom max height for video list
<RestorePreview
  snapshot={snapshot}
  onConfirm={handleRestore}
  maxHeight={600}
/>
```

Props:

- `snapshot: PlaylistSnapshot | null` - The snapshot to preview
- `onConfirm?: (snapshot: PlaylistSnapshot) => void` - Called when user confirms restore
- `onCancel?: () => void` - Called when user cancels
- `isRestoring?: boolean` - Whether restore is in progress
- `maxHeight?: number` - Maximum height for the video list (default: 400)
- `className?: string` - Additional CSS classes

Features:

- Displays playlist title and creation date
- Shows video count badge
- Validates snapshot structure and displays errors (Requirement 11.8)
- Shows warnings for old snapshots (> 30 days) and content hash mismatches
- Scrollable video list with thumbnails, titles, and channel names
- Position numbers for each video
- Confirm and Cancel buttons
- Loading state during restore
- Empty state when no snapshot is loaded
- Accessible with proper aria-labels

Hook:

```tsx
import { useRestorePreview } from '@/components/backup/RestorePreview';

const {
  snapshot,
  validationStatus,
  isRestoring,
  loadSnapshot,
  clearSnapshot,
  startRestore,
  finishRestore,
  canRestore,
} = useRestorePreview();

// Load a snapshot for preview
loadSnapshot(importedSnapshot);

// Check if restore is allowed
if (canRestore) {
  startRestore();
  await performRestore(snapshot);
  finishRestore();
}
```

Validation Status:

```tsx
import { getValidationStatus } from '@/components/backup/RestorePreview';

const status = getValidationStatus(snapshot);
// status.isValid - Whether the snapshot passes structural validation
// status.errors - Array of validation error messages
// status.warnings - Array of warning messages (old snapshot, hash mismatch)
// status.hashValid - Whether the content hash matches the video IDs
```

#### BackupConfirmationDialog

Requires user confirmation that a backup exists before proceeding with removal of videos from the source playlist.

```tsx
import { BackupConfirmationDialog } from '@/components/backup/BackupConfirmationDialog';

// Basic usage
<BackupConfirmationDialog
  open={showDialog}
  onOpenChange={setShowDialog}
  onConfirm={() => {
    // Proceed with video removal
    removeVideosFromSource();
  }}
/>

// With playlist details
<BackupConfirmationDialog
  open={showDialog}
  onOpenChange={setShowDialog}
  onConfirm={handleRemoval}
  onCancel={() => console.log('User cancelled')}
  playlistName="Watch Later"
  videoCount={42}
/>

// With loading state
<BackupConfirmationDialog
  open={showDialog}
  onOpenChange={setShowDialog}
  onConfirm={handleRemoval}
  loading={isRemoving}
/>
```

Props:

- `open: boolean` - Whether the dialog is open
- `onOpenChange: (open: boolean) => void` - Callback when dialog open state changes
- `onConfirm: () => void` - Called when user confirms they have a backup
- `onCancel?: () => void` - Called when user cancels (optional)
- `playlistName?: string` - Name of the playlist being removed from (default: 'source playlist')
- `videoCount?: number` - Number of videos to be removed (optional)
- `loading?: boolean` - Whether the confirmation action is loading (default: false)

Features:

- Warning icon and amber color scheme to indicate caution (Requirement 11.3)
- Clear message about the permanent nature of the action
- Displays playlist name and video count when provided
- Checklist of confirmations (backup downloaded, removal is permanent)
- Destructive button variant for confirm action
- Disabled buttons during loading state
- Loading text feedback ("Processing...")
- Accessible with proper aria-labels

Usage Pattern:

```tsx
const [showBackupDialog, setShowBackupDialog] = useState(false);
const [isRemoving, setIsRemoving] = useState(false);
const backupConfirmed = useAppStore((state) => state.backupConfirmed);

const handleRemoveFromSource = async () => {
  // Check if backup was confirmed
  if (!backupConfirmed) {
    setShowBackupDialog(true);
    return;
  }

  // Proceed with removal
  setIsRemoving(true);
  await removeVideos();
  setIsRemoving(false);
};

return (
  <>
    <Button onClick={handleRemoveFromSource}>
      Remove from Source Playlist
    </Button>

    <BackupConfirmationDialog
      open={showBackupDialog}
      onOpenChange={setShowBackupDialog}
      onConfirm={() => {
        confirmBackup(); // Store confirmation in state
        setShowBackupDialog(false);
        handleRemoveFromSource(); // Retry removal
      }}
      playlistName={playlist.title}
      videoCount={videos.length}
      loading={isRemoving}
    />
  </>
);
```

#### CachedAnalysisPrompt

Displays a prompt to restore cached analysis when available, showing cache age and prompting for refresh if older than 30 days.

```tsx
import { CachedAnalysisPrompt } from '@/components/backup/CachedAnalysisPrompt';

// Basic usage
<CachedAnalysisPrompt
  cache={cachedAnalysis}
  onRestore={() => {
    // Restore cached categories
    setCategories(cachedAnalysis.categories);
  }}
  onRefresh={() => {
    // Run fresh analysis
    runAnalysis();
  }}
/>

// With loading states
<CachedAnalysisPrompt
  cache={cachedAnalysis}
  onRestore={handleRestore}
  onRefresh={handleRefresh}
  isRestoring={isRestoring}
  isRefreshing={isRefreshing}
/>
```

Props:

- `cache: AnalysisCache` - The cached analysis to display
- `onRestore: () => void` - Called when user chooses to restore cached analysis
- `onRefresh: () => void` - Called when user chooses to run fresh analysis
- `isRestoring?: boolean` - Whether the restore operation is in progress
- `isRefreshing?: boolean` - Whether the refresh operation is in progress

Features:

- Displays cache age in human-readable format (e.g., "2 days ago", "3 hours ago") (Requirement 11.5)
- Shows category and video counts from cached analysis
- "Valid" or "Expired" badge based on 30-day expiration
- Warning message when cache is older than 30 days (Requirement 11.9)
- Highlights refresh button when cache is old to encourage fresh analysis
- Two action buttons: "Restore Cached Analysis" and "Run Fresh Analysis"
- Loading states for both restore and refresh operations
- Informational text explaining what restoring does (saves time and API costs)
- Accessible with proper aria-labels

Cache Age Formatting:

- Less than 1 minute: "just now"
- Less than 1 hour: "X minutes ago"
- Less than 1 day: "X hours ago"
- Less than 30 days: "X days ago"
- 30+ days: "X months ago"

Usage Pattern:

```tsx
import { getCachedAnalysis, getCacheStatus } from '@/lib/cache';
import { CachedAnalysisPrompt } from '@/components/backup/CachedAnalysisPrompt';

const AnalyzePage = () => {
  const [showCachePrompt, setShowCachePrompt] = useState(false);
  const [cachedAnalysis, setCachedAnalysis] = useState<AnalysisCache | null>(
    null,
  );

  useEffect(() => {
    // Check for cached analysis
    const cache = getCachedAnalysis(playlistId, contentHash);
    if (cache) {
      setCachedAnalysis(cache);
      setShowCachePrompt(true);
    }
  }, [playlistId, contentHash]);

  const handleRestore = () => {
    if (cachedAnalysis) {
      // Restore categories from cache
      setCategories(cachedAnalysis.categories);
      setShowCachePrompt(false);
    }
  };

  const handleRefresh = async () => {
    setShowCachePrompt(false);
    // Run fresh analysis
    await runAnalysis();
  };

  return (
    <>
      {showCachePrompt && cachedAnalysis && (
        <CachedAnalysisPrompt
          cache={cachedAnalysis}
          onRestore={handleRestore}
          onRefresh={handleRefresh}
        />
      )}
      {/* Rest of analyze page */}
    </>
  );
};
```

## Feature Components Structure

```
components/
├── auth/                   # Authentication UI
│   ├── ConnectButton.tsx   # YouTube OAuth connection button (implemented)
│   └── UserMenu.tsx        # User profile dropdown menu (implemented)
│
├── backup/                 # Snapshot/restore UI
│   ├── BackupConfirmationDialog.tsx # Confirm backup before removal (implemented)
│   ├── CachedAnalysisPrompt.tsx # Show cached analysis option (implemented)
│   ├── RestorePreview.tsx  # Preview snapshot before restore (implemented)
│   ├── SnapshotDownload.tsx # Download snapshot as JSON (implemented)
│   └── SnapshotImport.tsx  # Import snapshot from file (implemented)
│
├── category/               # Category management UI
│   ├── CategoryCard.tsx    # Individual category display (implemented)
│   ├── CategoryEditor.tsx  # Category editing: rename, merge, split (implemented)
│   ├── CategoryList.tsx    # List of suggested categories (implemented)
│   └── VideoAssignment.tsx # Drag-drop video assignment (implemented)
│
├── playlist/               # Playlist display components
│   ├── PlaylistCard.tsx    # Individual playlist card (implemented)
│   ├── PlaylistGrid.tsx    # Grid of playlist cards (implemented)
│   └── VideoPreview.tsx    # Video preview grid with virtual scrolling (implemented)
│
├── progress/               # Progress indicators
│   ├── ProgressBar.tsx     # Linear progress bar with label, percentage, and item tracking
│   ├── MultiStepProgress   # Multi-step progress indicator (exported from ProgressBar.tsx)
│   ├── StatusIndicator.tsx # Status display with dot, badge, and operation status variants
│   └── ExecutionResumePrompt.tsx # Resume execution UI with progress display (implemented)
│
└── ui/                     # shadcn/ui primitives
```

## Conventions

- Components are grouped by feature domain, not by type
- Use shadcn/ui components as building blocks for feature components
- Add `'use client'` directive for interactive components
- Use `cn()` from `@/lib/utils` for conditional class merging
- Export components as named exports

### Error Handling Components

| Component                  | Description                                        | Requirements  |
| -------------------------- | -------------------------------------------------- | ------------- |
| `ErrorBoundary`            | React Error Boundary for catching component errors | 1.7, 2.9, 8.5 |
| `ErrorMessage`             | Inline error message with retry functionality      | 1.7, 2.9, 8.5 |
| `ErrorPage`                | Full-page error display                            | 1.7, 2.9, 8.5 |
| `Toast` / `ToastContainer` | Toast notifications for non-blocking errors        | 1.7, 2.9, 8.5 |

See [Error Handling Components README](./error/README.md) for detailed documentation.

#### Quick Usage

```tsx
// Wrap components with ErrorBoundary
import { ErrorBoundary } from '@/components/error';

<ErrorBoundary>
  <YourComponent />
</ErrorBoundary>;

// Show inline errors
import { ErrorMessage } from '@/components/error';

{
  error && (
    <ErrorMessage
      error={error}
      onRetry={handleRetry}
      onDismiss={() => setError(null)}
    />
  );
}

// Use toast notifications
import { useToast } from '@/lib/hooks/useToast';
import { ToastContainer } from '@/components/error';

const { toasts, removeToast, showError, showSuccess } = useToast();

try {
  await someAction();
  showSuccess('Action completed!');
} catch (error) {
  showError(error);
}

<ToastContainer toasts={toasts} onRemove={removeToast} />;
```
