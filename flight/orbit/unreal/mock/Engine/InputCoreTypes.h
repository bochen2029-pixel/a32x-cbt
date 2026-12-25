// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

struct FKey
{
	FKey() = default;
	explicit FKey(const TCHAR* InName) : Name(InName) {}
	bool IsValid() const { return !Name.IsNone(); }
	bool operator==(const FKey& Other) const { return Name == Other.Name; }
	bool operator<(const FKey& Other) const { return Name < Other.Name; }
	FName Name;
};

// Every member the plugin names, and only as the page on EKeys lists them.
#define MOCK_EVERY_KEY(Each) \
	Each(A) Each(B) Each(C) Each(D) Each(E) Each(F) Each(G) Each(H) Each(I) Each(J) Each(K) Each(L) Each(M) Each(N) Each(O) Each(P) Each(Q) Each(R) Each(S) Each(T) Each(U) Each(V) Each(W) Each(X) Each(Y) Each(Z) \
	Each(Zero) Each(One) Each(Two) Each(Three) Each(Four) Each(Five) Each(Six) Each(Seven) Each(Eight) Each(Nine) \
	Each(SpaceBar) Each(Enter) Each(BackSpace) Each(Escape) Each(Tab) Each(LeftShift) Each(RightShift) Each(Up) Each(Down) Each(Left) Each(Right) \
	Each(Comma) Each(Period) Each(Equals) Each(Hyphen) Each(Add) Each(Subtract) Each(Backslash) Each(Apostrophe) Each(Tilde) \
	Each(F1) Each(F2) Each(F3) Each(F4) Each(F5) Each(F6) Each(F7) Each(F8) Each(F9) Each(F10) Each(F11) Each(F12) \
	Each(MouseX) Each(MouseY) Each(MouseWheelAxis) Each(LeftMouseButton) Each(RightMouseButton) \
	Each(Gamepad_LeftX) Each(Gamepad_LeftY) Each(Gamepad_RightX) Each(Gamepad_RightY) Each(Gamepad_LeftTriggerAxis) Each(Gamepad_RightTriggerAxis) \
	Each(Gamepad_FaceButton_Bottom) Each(Gamepad_FaceButton_Right) Each(Gamepad_FaceButton_Left) Each(Gamepad_FaceButton_Top) \
	Each(Gamepad_LeftShoulder) Each(Gamepad_RightShoulder) Each(Gamepad_Special_Left) Each(Gamepad_Special_Right) \
	Each(Gamepad_DPad_Up) Each(Gamepad_DPad_Down) Each(Gamepad_DPad_Left) Each(Gamepad_DPad_Right)
struct EKeys
{
#define MOCK_KEY(Name) static const FKey Name;
	MOCK_EVERY_KEY(MOCK_KEY)
#undef MOCK_KEY
	static const FKey Invalid;
};
