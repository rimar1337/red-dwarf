import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSetAtom } from "jotai";
import { useEffect } from "react";

import { pendingLightboxAtom } from "~/components/PostEmbeds";

export type { LightboxProps } from "~/components/PostEmbeds";

export const Route = createFileRoute("/profile/$did/post/$rkey/image/$i")({
  component: Lightbox,
});

export function Lightbox() {
  const { did, rkey, i } = Route.useParams();
  const navigate = useNavigate();
  const setPendingLightbox = useSetAtom(pendingLightboxAtom);

  useEffect(() => {
    setPendingLightbox({ rkey, index: Number(i) || 0 });
    navigate({
      to: "/profile/$did/post/$rkey",
      params: { did, rkey },
      replace: true,
      resetScroll: false,
    });
  }, [did, rkey, i, navigate, setPendingLightbox]);

  return null;
}
