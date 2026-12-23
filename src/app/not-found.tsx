import { Text, VStack } from "@chakra-ui/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BigTitle } from "@/components/quick-game/kit";

export default function NotFound() {
  return (
    <VStack gap={4} minH="70dvh" justify="center" px={5} textAlign="center" maxW="600px" mx="auto">
      <BigTitle>This page isn’t here</BigTitle>
      <Text color="fg.muted" fontSize="16px" maxW="300px">
        The game may have been deleted, or the link is wrong.
      </Text>
      <Link href="/">
        <Button mt={2}>See all games</Button>
      </Link>
    </VStack>
  );
}
