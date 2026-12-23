"use client";

import { Text, VStack } from "@chakra-ui/react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { BigTitle } from "@/components/quick-game/kit";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const router = useRouter();
  const [trying, startTransition] = useTransition();
  return (
    <VStack gap={4} minH="70dvh" justify="center" px={5} textAlign="center" maxW="600px" mx="auto">
      <BigTitle>That didn’t load</BigTitle>
      <Text color="fg.muted" fontSize="16px" maxW="300px">
        Check your signal and try again. Scores entered on this phone are still here.
      </Text>
      <Button
        mt={2}
        loading={trying}
        loadingText="Trying again"
        onClick={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      >
        Try again
      </Button>
    </VStack>
  );
}
