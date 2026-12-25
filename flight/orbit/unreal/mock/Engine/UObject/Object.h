// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"
#include "UObject/ObjectMacros.h"

// A class of the engine's or the plugin's, as something to make objects from.
class UClass
{
public:
	using FMake = UObject* (*)();
	UClass(const TCHAR* InName, UClass* InSuper, FMake InMake) : Name(InName), Super(InSuper), Make(InMake) {}
	bool IsChildOf(const UClass* Other) const { for (const UClass* C = this; C; C = C->Super) if (C == Other) return true; return false; }
	UObject* GetDefaultObject();

	const TCHAR* Name;
	UClass* Super;
	FMake Make;

private:
	UObject* Default = nullptr;
};

// The engine's own classes give theirs with this; the plugin's get it from mock/uht.mjs.
#define MOCK_CLASS(Class, Parent) \
public: \
	using Super = Parent; \
	using ThisClass = Class; \
	static UClass* StaticClass() { static UClass C(L"" #Class, Parent::StaticClass(), []() -> UObject* { return new Class; }); return &C; } \
	virtual UClass* GetClass() const override { return StaticClass(); }

class UObject
{
public:
	UObject() = default;
	virtual ~UObject() = default;
	UObject(const UObject&) = delete;
	UObject& operator=(const UObject&) = delete;

	static UClass* StaticClass() { static UClass C(L"UObject", nullptr, []() -> UObject* { return new UObject; }); return &C; }
	virtual UClass* GetClass() const { return StaticClass(); }
	virtual UWorld* GetWorld() const { return Outer ? Outer->GetWorld() : nullptr; }
	FString GetName() const { return FString(GetClass()->Name); }
	bool IsA(const UClass* Class) const { return GetClass()->IsChildOf(Class); }
	UObject* GetOuter() const { return Outer; }

	UObject* Outer = nullptr;   // the mock's own way in

protected:
	template <class T>
	T* CreateDefaultSubobject(FName Name)
	{
		T* Object = new T;
		Object->Outer = this;
		MockAdopt(Object, Name);
		return Object;
	}
	virtual void MockAdopt(UObject*, FName) {}
};

template <class T>
T* NewObject(UObject* Outer)
{
	T* Object = static_cast<T*>(T::StaticClass()->Make());
	Object->Outer = Outer;
	return Object;
}

// by the class an object says it is of, as an engine without run-time types has to
template <class T>
T* Cast(UObject* Object) { return Object && Object->IsA(T::StaticClass()) ? static_cast<T*>(Object) : nullptr; }
template <class T, class U>
T* Cast(const TObjectPtr<U>& Object) { return Cast<T>(static_cast<UObject*>(Object.Get())); }

template <class T>
const T* GetDefault() { return static_cast<const T*>(T::StaticClass()->GetDefaultObject()); }

inline UObject* UClass::GetDefaultObject()
{
	if (!Default) Default = Make();
	return Default;
}
