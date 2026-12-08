import { ModalSheet } from "./ActionSheet";
import { Button } from "./Button";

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
      footer={
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            Block
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-1 px-6 text-sm leading-5 text-gray-600 dark:text-gray-400">
        <p>They won't be able to see your posts or interact with you.</p>
        <p>You can unblock them from their profile.</p>
      </div>
    </ModalSheet>
  );
}
