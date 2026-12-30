"use client";

import { Box, chakra, Spinner } from "@chakra-ui/react";
import { useRef, useState } from "react";
import { LuCamera } from "react-icons/lu";
import { AVATAR_FILLS, C, Initials } from "@/components/hold-the-crease/crease-theme";
import { toaster } from "@/components/ui/toaster";

const Btn = chakra("button");
const SIDE = 384;

/**
 * A small square JPEG of a photo. Making it on the phone keeps uploads quick at
 * the ground, and drops the location that cameras write into pictures.
 */
async function toSquare(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIDE;
    const ctx = canvas.getContext("2d");
    if (!side || !ctx) throw new Error("Not a picture");
    // Faces sit above the middle of a tall photo.
    const left = (img.naturalWidth - side) / 2;
    const top = (img.naturalHeight - side) * 0.35;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, left, top, side, side, 0, 0, SIDE, SIDE);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No picture came out"))), "image/jpeg", 0.85),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Your face, tapped to change it. */
export function PhotoPicker({
  name,
  photo,
  busy,
  onPick,
  size = 116,
}: {
  name: string;
  photo: string | null;
  busy?: boolean;
  onPick: (photo: Blob) => void;
  size?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const working = reading || busy;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setReading(true);
    try {
      onPick(await toSquare(file));
    } catch {
      toaster.create({ type: "error", title: "Couldn’t open that photo. Try another one." });
    } finally {
      setReading(false);
      if (input.current) input.current.value = ""; // so the same photo can be picked again
    }
  };

  return (
    <Btn
      type="button"
      onClick={() => input.current?.click()}
      disabled={working}
      aria-label={photo ? "Change your photo" : "Add your photo"}
      aria-busy={working}
      position="relative"
      flexShrink={0}
      borderRadius="full"
      cursor="pointer"
    >
      <Initials name={name || "?"} fill={AVATAR_FILLS[0]} size={size} photo={photo} />
      <Box
        position="absolute"
        right="-2px"
        bottom="-2px"
        w="40px"
        h="40px"
        borderRadius="full"
        bg={C.text}
        color={C.ground}
        borderWidth="3px"
        borderColor={C.ground}
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        {working ? <Spinner size="xs" borderWidth="2px" /> : <LuCamera size={18} />}
      </Box>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </Btn>
  );
}
