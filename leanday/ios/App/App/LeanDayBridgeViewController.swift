import Capacitor

final class LeanDayBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginType(LeanDayHealthPlugin.self)
    }
}
