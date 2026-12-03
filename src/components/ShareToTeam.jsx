import { useState } from "react";
import toast from "react-hot-toast";
import { Copy, MessageCircle, Share2 } from "lucide-react";
import { Button, Modal } from "./ui";

/**
 * "Share with team": the details of an order or enquiry as a ready message,
 * to send on WhatsApp to a colleague or the team group (WhatsApp lets you
 * pick the chat), or copy. The text can be changed before sending (e.g.
 * add "Ravi, please call and confirm today").
 */
export default function ShareToTeam({ title, text, small = false }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");

  const start = () => {
    setMessage(text());
    setOpen(true);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Copied. Paste it in any chat.");
    } catch {
      toast.error("Couldn't copy: select the text and copy it.");
    }
  };
  const canShare = typeof navigator !== "undefined" && Boolean(navigator.share);

  return (
    <>
      <Button variant="secondary" className={small ? "!px-2.5 !py-1.5 text-xs" : ""} onClick={start}>
        <Share2 className={small ? "size-3.5" : "size-4"} /> Share with team
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={copy}>
              <Copy className="size-4" /> Copy
            </Button>
            {canShare && (
              <Button variant="secondary" onClick={() => navigator.share({ text: message }).catch(() => {})}>
                <Share2 className="size-4" /> Other apps
              </Button>
            )}
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-2 text-sm font-medium text-white hover:bg-[#1ebe5a]"
              onClick={() => setOpen(false)}
            >
              <MessageCircle className="size-4" /> Send on WhatsApp
            </a>
          </div>
        }
      >
        <p className="mb-2 text-xs text-slate-500">
          Add a line for your colleague if you like (e.g. who should handle it). WhatsApp then asks which chat or group to send it to.
        </p>
        <textarea className="input font-mono text-xs leading-5" rows={14} value={message} onChange={(e) => setMessage(e.target.value)} />
      </Modal>
    </>
  );
}
