package dev.zemco.schemalens.settings

import dev.zemco.schemalens.auth.User

class UserLimitReachedException : RuntimeException()

fun checkUserLimit(user: User, limit: Int?, currentCount: () -> Long) {
    if (!user.admin && limit != null && currentCount() >= limit) {
        throw UserLimitReachedException()
    }
}
