

export default function WeatherHeader() {
    // Generate snowflakes
    const snowflakes = Array.from({ length: 20 }).map((_, i) => ({
        id: i,
        left: Math.random() * 100 + '%',
        animationDuration: 3 + Math.random() * 5 + 's',
        animationDelay: Math.random() * 5 + 's',
        opacity: 0.5 + Math.random() * 0.5
    }));

    // Generate clouds
    const clouds = [
        { id: 1, left: '-5%', top: '-20px', width: '120px', height: '80px', animationDelay: '0s' },
        { id: 2, left: '20%', top: '-10px', width: '150px', height: '90px', animationDelay: '2s' },
        { id: 3, left: '50%', top: '-30px', width: '180px', height: '100px', animationDelay: '4s' },
        { id: 4, left: '80%', top: '-15px', width: '140px', height: '85px', animationDelay: '1s' },
    ];

    return (
        <div className="weather-container">
            {/* Clouds */}
            {clouds.map((cloud) => (
                <div
                    key={cloud.id}
                    className="weather-cloud"
                    style={{
                        left: cloud.left,
                        top: cloud.top,
                        width: cloud.width,
                        height: cloud.height,
                        animation: `cloudFloat 8s infinite alternate ease-in-out ${cloud.animationDelay}`
                    }}
                />
            ))}

            {/* Snow */}
            {snowflakes.map((flake) => (
                <div
                    key={flake.id}
                    className="weather-snow"
                    style={{
                        left: flake.left,
                        animation: `snowfall ${flake.animationDuration} linear infinite ${flake.animationDelay}`,
                        opacity: flake.opacity
                    }}
                />
            ))}
        </div>
    );
}
