const { getSavedItems, removeItem } = require("../../utils/storage")
const { getUserVolunteers, removeUserVolunteer, replaceUserVolunteers } = require("../../utils/apiClient")
const { ensureSession } = require("../../utils/session")

Page({
  data: {
    items: [],
    syncStatus: "local",
    syncing: false
  },

  onShow() {
    this.setData({
      items: getSavedItems(),
      syncStatus: "local"
    })
    this.syncFromCloud()
  },

  syncFromCloud() {
    const localItems = getSavedItems()
    this.setData({ syncing: true })
    ensureSession()
      .then((session) => getUserVolunteers(session)
        .then((cloudList) => {
          const cloudItems = cloudList.items || []
          const merged = mergeItems(localItems, cloudItems)
          wx.setStorageSync("saved_volunteer_items", merged)
          this.setData({
            items: merged,
            syncStatus: "cloud"
          })
          if (merged.length !== cloudItems.length) {
            return replaceUserVolunteers(session, merged)
          }
          return cloudList
        }))
      .catch(() => {
        this.setData({
          syncStatus: "local-fallback"
        })
      })
      .finally(() => {
        this.setData({ syncing: false })
      })
  },

  removeCollege(event) {
    const id = event.currentTarget.dataset.id
    const items = removeItem(id)
    this.setData({ items })
    ensureSession()
      .then((session) => removeUserVolunteer(session, id))
      .catch(() => null)
    wx.showToast({
      title: "已移除",
      icon: "none"
    })
  }
})

function mergeItems(localItems, cloudItems) {
  const byId = {}
  cloudItems.concat(localItems).forEach((item) => {
    if (!item || !item.id) return
    const existing = byId[item.id]
    if (!existing || Number(item.savedAt || 0) >= Number(existing.savedAt || 0)) {
      byId[item.id] = item
    }
  })
  return Object.values(byId).sort((a, b) => Number(a.savedAt || 0) - Number(b.savedAt || 0))
}
