// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "HAL/Platform.h"

#include <algorithm>
#include <cmath>
#include <cwchar>
#include <functional>
#include <initializer_list>
#include <memory>
#include <string>
#include <type_traits>
#include <utility>
#include <vector>

class UClass;
class UObject;
class UWorld;

// ---- text ----

// What may be handed to a format: numbers and wide text. The engine refuses the rest when it compiles, and so does this.
template <class T>
struct TMockPrintable
{
	using D = std::decay_t<T>;
	static constexpr bool Value = std::is_arithmetic_v<D> || std::is_enum_v<D> || std::is_same_v<D, const TCHAR*> || std::is_same_v<D, TCHAR*> || std::is_same_v<D, const void*>;
};
std::wstring MockFormat(const TCHAR* Format, ...);

class FString
{
public:
	FString() = default;
	FString(const TCHAR* Text) : S(Text ? Text : L"") {}
	explicit FString(const std::wstring& Text) : S(Text) {}

	const TCHAR* operator*() const { return S.c_str(); }
	int32 Len() const { return static_cast<int32>(S.size()); }
	bool IsEmpty() const { return S.empty(); }
	bool Contains(const TCHAR* Part) const { return S.find(Part) != std::wstring::npos; }
	bool operator==(const FString& Other) const { return S == Other.S; }
	bool operator<(const FString& Other) const { return S < Other.S; }
	FString& operator+=(const FString& Other) { S += Other.S; return *this; }
	friend FString operator+(const FString& A, const FString& B) { return FString(A.S + B.S); }

	template <class... Types>
	static FString Printf(const TCHAR* Format, Types... Args)
	{
		static_assert((TMockPrintable<Types>::Value && ...), "FString::Printf takes numbers and const TCHAR*: give an FString as *Text");
		return FString(MockFormat(Format, Args...));
	}

private:
	std::wstring S;
};

struct FMockUTF8ToTCHAR
{
	std::wstring S;
	explicit FMockUTF8ToTCHAR(const char* Text);
};
struct FMockTCHARToUTF8
{
	std::string S;
	explicit FMockTCHARToUTF8(const TCHAR* Text);
};
#define UTF8_TO_TCHAR(Text) (FMockUTF8ToTCHAR(Text).S.c_str())
#define TCHAR_TO_UTF8(Text) (FMockTCHARToUTF8(Text).S.c_str())

class FName
{
public:
	FName() = default;
	FName(const TCHAR* Name) : S(Name) {}
	FName(const ANSICHAR* Name) : S(FMockUTF8ToTCHAR(Name).S) {}
	bool operator==(const FName& Other) const { return S == Other.S; }
	bool operator<(const FName& Other) const { return S < Other.S; }
	bool IsNone() const { return S.empty(); }
	FString ToString() const { return FString(S); }

private:
	std::wstring S;
};

class FText
{
public:
	static FText FromString(const FString& Text) { FText T; T.S = Text; return T; }
	const FString& ToString() const { return S; }

private:
	FString S;
};

struct FCString
{
	static int32 Atoi(const TCHAR* Text) { return static_cast<int32>(std::wcstol(Text, nullptr, 10)); }
	static float Atof(const TCHAR* Text) { return std::wcstof(Text, nullptr); }
};

// ---- containers ----

template <class T>
class TArray
{
public:
	TArray() = default;
	TArray(std::initializer_list<T> Items) : V(Items) {}
	int32 Num() const { return static_cast<int32>(V.size()); }
	int32 Add(const T& Item) { V.push_back(Item); return Num() - 1; }
	int32 Add(T&& Item) { V.push_back(std::move(Item)); return Num() - 1; }
	void Reserve(int32 Count) { V.reserve(static_cast<size_t>(Count)); }
	void Reset() { V.clear(); }
	void Empty() { V.clear(); }
	void SetNumUninitialized(int32 Count) { V.resize(static_cast<size_t>(Count)); }
	bool IsValidIndex(int32 Index) const { return Index >= 0 && Index < Num(); }
	bool Contains(const T& Item) const { return std::find(V.begin(), V.end(), Item) != V.end(); }
	T& operator[](int32 Index) { check(IsValidIndex(Index)); return V[static_cast<size_t>(Index)]; }
	const T& operator[](int32 Index) const { check(IsValidIndex(Index)); return V[static_cast<size_t>(Index)]; }
	T& Last() { check(Num() > 0); return V.back(); }
	T* GetData() { return V.data(); }
	const T* GetData() const { return V.data(); }
	void Sort() { std::sort(V.begin(), V.end()); }
	auto begin() { return V.begin(); }
	auto end() { return V.end(); }
	auto begin() const { return V.begin(); }
	auto end() const { return V.end(); }

private:
	std::vector<T> V;
};
template <>
class TArray<bool>;   // the engine's holds real bools; none is wanted here

template <class T>
class TSharedPtr
{
public:
	TSharedPtr() = default;
	explicit TSharedPtr(std::shared_ptr<T> In) : P(std::move(In)) {}
	bool IsValid() const { return P != nullptr; }
	T* operator->() const { check(P != nullptr); return P.get(); }

private:
	std::shared_ptr<T> P;
};

// ---- numbers ----

struct FMath
{
	template <class T>
	static T Max(T A, T B) { return A > B ? A : B; }
	template <class T>
	static T Min(T A, T B) { return A < B ? A : B; }
	template <class T>
	static T Abs(T V) { return V < 0 ? -V : V; }
	template <class T>
	static T Clamp(T V, T Lo, T Hi) { return V < Lo ? Lo : V > Hi ? Hi : V; }
};

struct FVector
{
	double X, Y, Z;
	FVector() : X(0), Y(0), Z(0) {}
	FVector(double InX, double InY, double InZ) : X(InX), Y(InY), Z(InZ) {}
	FVector operator+(const FVector& V) const { return FVector(X + V.X, Y + V.Y, Z + V.Z); }
	FVector operator-(const FVector& V) const { return FVector(X - V.X, Y - V.Y, Z - V.Z); }
	FVector operator*(const FVector& V) const { return FVector(X * V.X, Y * V.Y, Z * V.Z); }
	FVector operator*(double S) const { return FVector(X * S, Y * S, Z * S); }
	double Size() const { return std::sqrt(X * X + Y * Y + Z * Z); }
	bool Equals(const FVector& V, double Tolerance) const { return std::fabs(X - V.X) <= Tolerance && std::fabs(Y - V.Y) <= Tolerance && std::fabs(Z - V.Z) <= Tolerance; }
	bool ContainsNaN() const { return !std::isfinite(X) || !std::isfinite(Y) || !std::isfinite(Z); }
	static const FVector ForwardVector, RightVector, UpVector, ZeroVector;
};

struct FVector2D
{
	double X = 0, Y = 0;
	FVector2D() = default;
	FVector2D(double InX, double InY) : X(InX), Y(InY) {}
};

struct FQuat
{
	double X, Y, Z, W;
	FQuat() : X(0), Y(0), Z(0), W(1) {}
	FQuat(double InX, double InY, double InZ, double InW) : X(InX), Y(InY), Z(InZ), W(InW) {}
	FQuat Inverse() const { return FQuat(-X, -Y, -Z, W); }
	// A * B turns by B first, then by A, as the engine's page on TQuat has it.
	FQuat operator*(const FQuat& B) const
	{
		return FQuat(W * B.X + X * B.W + Y * B.Z - Z * B.Y, W * B.Y - X * B.Z + Y * B.W + Z * B.X, W * B.Z + X * B.Y - Y * B.X + Z * B.W, W * B.W - X * B.X - Y * B.Y - Z * B.Z);
	}
	FVector RotateVector(const FVector& V) const
	{
		const FVector T(2 * (Y * V.Z - Z * V.Y), 2 * (Z * V.X - X * V.Z), 2 * (X * V.Y - Y * V.X));
		return FVector(V.X + W * T.X + Y * T.Z - Z * T.Y, V.Y + W * T.Y + Z * T.X - X * T.Z, V.Z + W * T.Z + X * T.Y - Y * T.X);
	}
	bool IsNormalized() const { return std::fabs(X * X + Y * Y + Z * Z + W * W - 1) < 0.01; }
	static const FQuat Identity;
};

struct FTransform
{
	FQuat Rotation;
	FVector Translation, Scale3D{1, 1, 1};
	FTransform() = default;
	FTransform(const FQuat& R, const FVector& T, const FVector& S) : Rotation(R), Translation(T), Scale3D(S) {}
	FVector GetLocation() const { return Translation; }
	FQuat GetRotation() const { return Rotation; }
	FVector GetScale3D() const { return Scale3D; }
	FVector TransformPosition(const FVector& V) const { return Translation + Rotation.RotateVector(V * Scale3D); }
	static const FTransform Identity;
};

struct FLinearColor
{
	float R = 0, G = 0, B = 0, A = 0;
	FLinearColor() = default;
	FLinearColor(float InR, float InG, float InB, float InA) : R(InR), G(InG), B(InB), A(InA) {}
};
struct FColor
{
	uint8 R = 0, G = 0, B = 0, A = 0;
	FColor() = default;
	FColor(uint8 InR, uint8 InG, uint8 InB, uint8 InA) : R(InR), G(InG), B(InB), A(InA) {}
};

// ---- the log ----

namespace ELogVerbosity
{
	enum Type { NoLogging, Fatal, Error, Warning, Display, Log, Verbose, VeryVerbose, All = VeryVerbose };
}
struct FLogCategoryBase
{
	const TCHAR* Name;
};
void MockLog(const FLogCategoryBase& Category, ELogVerbosity::Type Verbosity, const std::wstring& Text);

#define DECLARE_LOG_CATEGORY_EXTERN(Name, Default, CompileTime) extern struct FLogCategory##Name : FLogCategoryBase { FLogCategory##Name() : FLogCategoryBase{L"" #Name} { (void)ELogVerbosity::Default; (void)ELogVerbosity::CompileTime; } } Name
#define DEFINE_LOG_CATEGORY(Name) FLogCategory##Name Name
template <class... Types>
void MockLogFormat(const FLogCategoryBase& Category, ELogVerbosity::Type Verbosity, const TCHAR* Format, Types... Args)
{
	static_assert((TMockPrintable<Types>::Value && ...), "UE_LOG takes numbers and const TCHAR*: give an FString as *Text");
	MockLog(Category, Verbosity, MockFormat(Format, Args...));
}
#define UE_LOG(Category, Verbosity, Format, ...) MockLogFormat(Category, ELogVerbosity::Verbosity, L"" Format __VA_OPT__(,) __VA_ARGS__)

// ---- delegates ----

template <class Param>
class TMockMulticast
{
public:
	template <class UserClass, class Base>
	void AddUObject(UserClass* Object, void (Base::*Function)(Param))
	{
		static_assert(std::is_base_of_v<UObject, UserClass>, "AddUObject wants a UObject");
		Calls.push_back([Object, Function](Param P) { (Object->*Function)(P); });
	}
	void Broadcast(Param P) const
	{
		for (const auto& Call : Calls) Call(P);
	}
	bool IsBound() const { return !Calls.empty(); }

private:
	std::vector<std::function<void(Param)>> Calls;
};
#define DECLARE_MULTICAST_DELEGATE_OneParam(Name, Param) typedef TMockMulticast<Param> Name

// ---- objects ----

template <class T>
class TObjectPtr
{
public:
	TObjectPtr() = default;
	TObjectPtr(std::nullptr_t) {}
	TObjectPtr(T* In) : P(In) {}
	template <class U, class = std::enable_if_t<std::is_convertible_v<U*, T*>>>
	TObjectPtr(const TObjectPtr<U>& In) : P(In.Get()) {}
	T* Get() const { return P; }
	T* operator->() const { check(P != nullptr); return P; }
	T& operator*() const { check(P != nullptr); return *P; }
	operator T*() const { return P; }

private:
	T* P = nullptr;
};
