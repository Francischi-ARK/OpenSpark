import Capacitor
import Foundation
import HealthKit

@objc(LeanDayHealthPlugin)
public final class LeanDayHealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LeanDayHealthPlugin"
    public let jsName = "LeanDayHealth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readToday", returnType: CAPPluginReturnPromise),
    ]

    private let healthStore = HKHealthStore()

    @objc public func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": HKHealthStore.isHealthDataAvailable()])
    }

    @objc public func requestAuthorization(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.resolve(["authorized": false])
            return
        }
        healthStore.requestAuthorization(toShare: [], read: readTypes) { success, error in
            DispatchQueue.main.async {
                if let error {
                    call.reject("无法请求 Apple 健康读取权限。", nil, error)
                    return
                }
                // HealthKit intentionally doesn't reveal per-type read denial.
                call.resolve(["authorized": success])
            }
        }
    }

    @objc public func readToday(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable(),
              let stepType = HKObjectType.quantityType(forIdentifier: .stepCount),
              let energyType = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) else {
            call.reject("当前设备不支持 Apple 健康。")
            return
        }

        let start = Calendar.current.startOfDay(for: Date())
        let end = Date()
        let group = DispatchGroup()
        let lock = NSLock()
        var steps = 0.0
        var activeEnergy = 0.0
        var workoutMinutes = 0.0
        var queryError: Error?

        group.enter()
        cumulativeSum(type: stepType, unit: .count(), start: start, end: end) { value, error in
            lock.lock()
            steps = value
            queryError = queryError ?? error
            lock.unlock()
            group.leave()
        }

        group.enter()
        cumulativeSum(type: energyType, unit: .kilocalorie(), start: start, end: end) { value, error in
            lock.lock()
            activeEnergy = value
            queryError = queryError ?? error
            lock.unlock()
            group.leave()
        }

        group.enter()
        workoutDuration(start: start, end: end) { value, error in
            lock.lock()
            workoutMinutes = value
            queryError = queryError ?? error
            lock.unlock()
            group.leave()
        }

        group.notify(queue: .main) {
            if let queryError {
                call.reject("无法读取今日 Apple 健康数据。", nil, queryError)
                return
            }
            call.resolve([
                "steps": Int(steps.rounded()),
                "activeEnergyKcal": Int(activeEnergy.rounded()),
                "workoutMinutes": Int(workoutMinutes.rounded()),
                "syncedAt": ISO8601DateFormatter().string(from: Date()),
            ])
        }
    }

    private var readTypes: Set<HKObjectType> {
        var types: Set<HKObjectType> = [HKObjectType.workoutType()]
        if let steps = HKObjectType.quantityType(forIdentifier: .stepCount) { types.insert(steps) }
        if let energy = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) { types.insert(energy) }
        return types
    }

    private func cumulativeSum(
        type: HKQuantityType,
        unit: HKUnit,
        start: Date,
        end: Date,
        completion: @escaping (Double, Error?) -> Void
    ) {
        let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
        let query = HKStatisticsQuery(
            quantityType: type,
            quantitySamplePredicate: predicate,
            options: .cumulativeSum
        ) { _, result, error in
            completion(result?.sumQuantity()?.doubleValue(for: unit) ?? 0, error)
        }
        healthStore.execute(query)
    }

    private func workoutDuration(
        start: Date,
        end: Date,
        completion: @escaping (Double, Error?) -> Void
    ) {
        let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
        let query = HKSampleQuery(
            sampleType: HKObjectType.workoutType(),
            predicate: predicate,
            limit: HKObjectQueryNoLimit,
            sortDescriptors: nil
        ) { _, samples, error in
            let seconds = (samples as? [HKWorkout])?.reduce(0) { $0 + $1.duration } ?? 0
            completion(seconds / 60, error)
        }
        healthStore.execute(query)
    }
}
