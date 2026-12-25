// Link.cpp - see Bridge/Link.h. MIT.

#include "Bridge/Link.h"

#include <chrono>
#include <thread>
#include <utility>

#include "../Quiet.h"

namespace rtr {

Link::Link(std::unique_ptr<Flight> flight, bool ownThread) : flight_(std::move(flight)), own_(ownThread), build_(flight_->build()) {}
Link::~Link() { close(); }

// Both sides' halves of the three slots: the writer's exchange releases what it has written, and the reader's acquires it.
void Link::serve(const Request& q) {
    if (q.replay == 1) {
        std::unique_ptr<Tape> t;
        { std::lock_guard<std::mutex> hold(mail_); t = std::move(tape_); }
        if (t) flight_->load(std::move(*t));
    }
    flight_->serve(q, &slot_[back_]);
    if (q.wantTape) {
        std::unique_ptr<std::string> s(new std::string(flight_->text()));
        std::lock_guard<std::mutex> hold(mail_);
        text_ = std::move(s);
    }
    back_ = middle_.exchange(back_ | FRESH, std::memory_order_acq_rel) & 3;
}

bool Link::post(const Request& q) {
    if (closed_.load(std::memory_order_relaxed)) return false;
    if (!own_) {
        serve(q);
        return true;
    }
    const unsigned w = written_.load(std::memory_order_relaxed);
    if (w - taken_.load(std::memory_order_acquire) >= QUEUE) return false;
    queue_[w % QUEUE] = q;
    written_.store(w + 1, std::memory_order_release);
    { std::lock_guard<std::mutex> hold(sleep_); }   // so that a sleeper has either seen the Request or is asleep to be woken
    wake_.notify_one();
    return true;
}

bool Link::latest(Frame* f, unsigned long long wanted, double patience) {
    using clock = std::chrono::steady_clock;
    const clock::time_point until = clock::now() + std::chrono::duration_cast<clock::duration>(std::chrono::duration<double>(own_ && patience > 0 ? patience : 0));
    for (;;) {
        if (middle_.load(std::memory_order_relaxed) & FRESH) {
            front_ = middle_.exchange(front_, std::memory_order_acq_rel) & 3;
            any_ = true;
        }
        if (any_ && slot_[front_].id >= wanted) break;
        if (clock::now() >= until) break;
        std::this_thread::yield();
    }
    if (any_) *f = slot_[front_];
    return any_;
}

void Link::load(Tape t) {
    std::unique_ptr<Tape> p(new Tape(std::move(t)));
    std::lock_guard<std::mutex> hold(mail_);
    tape_ = std::move(p);
}

bool Link::tapeText(std::string* text) {
    std::unique_ptr<std::string> s;
    { std::lock_guard<std::mutex> hold(mail_); s = std::move(text_); }
    if (!s) return false;
    *text = std::move(*s);
    return true;
}

void Link::close() {
    { std::lock_guard<std::mutex> hold(sleep_); closed_ = true; }
    wake_.notify_all();
}

bool Link::serveNext() {
    const unsigned k = taken_.load(std::memory_order_relaxed);
    if (k == written_.load(std::memory_order_acquire)) return false;
    serve(queue_[k % QUEUE]);
    taken_.store(k + 1, std::memory_order_release);
    return true;
}

void Link::run() {
    for (;;) {
        if (serveNext()) continue;
        std::unique_lock<std::mutex> hold(sleep_);
        const auto waiting = [&] { return taken_.load(std::memory_order_relaxed) != written_.load(std::memory_order_acquire); };
        wake_.wait(hold, [&] { return closed_ || waiting(); });
        if (!waiting()) return;   // closed, and nothing left to serve
    }
}

}   // namespace rtr
