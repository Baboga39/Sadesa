import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface BulkDeleteBarProps {
  selectedCount: number;
  isDeleting?: boolean;
  itemLabel?: string;
  onClear: () => void;
  onConfirmDelete: () => void;
}

/**
 * Action bar + confirmation dialog for bulk-deleting selected table rows.
 */
export function BulkDeleteBar({
  selectedCount,
  isDeleting = false,
  itemLabel = 'mục',
  onClear,
  onConfirmDelete,
}: BulkDeleteBarProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (selectedCount === 0) return null;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-2.5 text-sm">
        <div className="flex items-center gap-2 font-medium text-red-900">
          <span>
            Đã chọn {selectedCount} {itemLabel}
          </span>
          <button
            type="button"
            onClick={onClear}
            disabled={isDeleting}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" />
            Bỏ chọn
          </button>
        </div>

        <Button
          type="button"
          variant="danger"
          size="sm"
          disabled={isDeleting}
          onClick={() => setConfirmOpen(true)}
        >
          <Trash2 className="h-4 w-4" />
          <span>
            {isDeleting ? 'Đang xóa...' : `Xóa đã chọn (${selectedCount})`}
          </span>
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận xóa hàng loạt</DialogTitle>
            <DialogDescription>
              Bạn có chắc chắn muốn xóa vĩnh viễn{' '}
              <strong>
                {selectedCount} {itemLabel}
              </strong>{' '}
              đã chọn? Hành động này không thể hoàn tác.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={isDeleting}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isDeleting}
              onClick={() => {
                setConfirmOpen(false);
                onConfirmDelete();
              }}
            >
              <Trash2 className="h-4 w-4" />
              <span>{isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
