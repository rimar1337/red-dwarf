import { ModalSheet } from "./ActionSheet";

export function BlockConfirmDialog({
  open,
  onOpenChange,
  handle,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  handle: string;
  onConfirm: () => void;
}) {
  return (
    <ModalSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Block @${handle}?`}
      description="They won't be able to see your posts or interact with you."
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex-1 rounded-full bg-gray-100 px-4 py-2.5 font-semibold text-gray-900 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
            className="flex-1 rounded-full bg-gray-900 px-4 py-2.5 font-semibold text-white hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200"
          >
            Block
          </button>
        </div>
      }
    >
      <div className="px-6 text-sm leading-5 text-gray-600 dark:text-gray-400">
        You can unblock them from their profile.
      </div>
    </ModalSheet>
  );
}
