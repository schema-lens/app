package dev.zemco.schemalens.settings

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id

@Entity
class SystemSettings(
    @Id
    var id: Long = DEFAULT_ID,

    @Column(nullable = false)
    var registrationEnabled: Boolean = true,
) {
    companion object {
        const val DEFAULT_ID = 1L
    }
}
