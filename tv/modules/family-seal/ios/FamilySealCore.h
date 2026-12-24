#pragma once

// From seal/src/native.rs. Each answer goes back to family_seal_free once.
char *_Nullable family_seal_call(const char *_Nonnull request);
void family_seal_free(char *_Nullable answer);
