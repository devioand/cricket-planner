"use client";

import {
  Avatar,
  Box,
  Container,
  Flex,
  HStack,
  Menu,
  Portal,
  Spinner,
  Text,
} from "@chakra-ui/react";
import { startTransition, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-mark";
import { LuLogOut, LuUserRound } from "react-icons/lu";
import { toaster } from "@/components/ui/toaster";
import { authClient } from "@/lib/auth-client";
import { isFullScreen, isNavItemActive, NAV_ITEMS, useHydratedSession } from "./nav-items";

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = useHydratedSession();
  const [leaving, startLeaving] = useTransition();

  const isAuthed = !!session;

  if (isFullScreen(pathname)) return null;

  const handleSignOut = () =>
    startLeaving(async () => {
      const { error } = await authClient.signOut();
      if (error) {
        toaster.create({ type: "error", title: "Couldn’t sign out. Check your signal and try again." });
        return;
      }
      startTransition(() => {
        router.push("/login");
        router.refresh();
      });
    });

  const homeHref = isAuthed ? "/" : "/login";
  const showNav = !isPending && isAuthed;

  return (
    <Box
      as="header"
      bg="bg.surface"
      borderBottomWidth="1px"
      borderBottomColor="border.default"
      pt="calc(16px + env(safe-area-inset-top))"
      pb={4}
    >
      <Container maxW="7xl">
        <Flex justify="space-between" align="center">
          <HStack gap={{ base: 3, md: 8 }}>
            <Link
              href={homeHref}
              style={{ display: "flex", alignItems: "center" }}
            >
              <BrandLogo />
            </Link>

            {/* Desktop top nav. On mobile these live in the bottom tab bar. */}
            {showNav && (
              <HStack as="nav" display={{ base: "none", md: "flex" }} gap={1}>
                {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
                  const active = isNavItemActive(pathname, href);
                  return (
                    <Link key={href} href={href}>
                      <Button
                        variant={active ? "subtle" : "ghost"}
                        size="sm"
                        colorPalette="brand"
                        aria-current={active ? "page" : undefined}
                      >
                        <Icon />
                        {label}
                      </Button>
                    </Link>
                  );
                })}
              </HStack>
            )}
          </HStack>

          <HStack gap={{ base: 1.5, md: 3 }}>
            {showNav && (
              <Menu.Root positioning={{ placement: "bottom-end" }}>
                <Menu.Trigger asChild>
                  <Box
                    as="button"
                    borderRadius="full"
                    cursor="pointer"
                    transition="opacity 0.2s, box-shadow 0.2s"
                    aria-label={leaving ? "Signing out" : "Account menu"}
                    aria-busy={leaving}
                    _hover={{ opacity: 0.85 }}
                    _focusVisible={{
                      outline: "2px solid",
                      outlineColor: "brand.500",
                      outlineOffset: "2px",
                    }}
                  >
                    <Avatar.Root size="sm" colorPalette="brand">
                      {leaving ? (
                        <Spinner size="sm" />
                      ) : (
                        <Avatar.Fallback name={session.user.name || session.user.email} />
                      )}
                      {session.user.image && (
                        <Avatar.Image src={session.user.image} />
                      )}
                    </Avatar.Root>
                  </Box>
                </Menu.Trigger>
                <Portal>
                  <Menu.Positioner>
                    <Menu.Content minW="220px">
                      <Box px="3" py="2">
                        {session.user.name && (
                          <Text fontSize="sm" fontWeight="medium" truncate>
                            {session.user.name}
                          </Text>
                        )}
                        <Text fontSize="xs" color="fg.muted" truncate>
                          {session.user.email}
                        </Text>
                      </Box>
                      <Menu.Separator />
                      <Menu.Item value="profile" onClick={() => router.push("/me")}>
                        <LuUserRound />
                        <Box flex="1">Your profile</Box>
                      </Menu.Item>
                      <Menu.Item
                        value="signout"
                        onClick={handleSignOut}
                        color="red.fg"
                        _hover={{ bg: "red.subtle", color: "red.fg" }}
                      >
                        <LuLogOut />
                        <Box flex="1">Sign out</Box>
                      </Menu.Item>
                    </Menu.Content>
                  </Menu.Positioner>
                </Portal>
              </Menu.Root>
            )}
          </HStack>
        </Flex>
      </Container>
    </Box>
  );
}
