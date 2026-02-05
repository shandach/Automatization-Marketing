import { useEffect, useState } from 'react';
import './StarryBackground.css';

interface Star {
    id: number;
    top: string;
    left: string;
    size: string;
    animationDuration: string;
    animationDelay: string;
}

interface Constellation {
    id: number;
    top: string;
    left: string;
    scale: number;
    path: string;
    rotation: number;
    delay: string;
}

export default function StarryBackground() {
    const [stars, setStars] = useState<Star[]>([]);
    const [constellations, setConstellations] = useState<Constellation[]>([]);

    useEffect(() => {
        // Generates star field
        const newStars = Array.from({ length: 50 }).map((_, i) => ({
            id: i,
            top: `${Math.random() * 100}%`,
            left: `${Math.random() * 100}%`,
            size: `${Math.random() * 3 + 1}px`, // 1px to 4px
            animationDuration: `${Math.random() * 3 + 2}s`,
            animationDelay: `${Math.random() * 2}s`,
        }));
        setStars(newStars);

        // Generate constellations
        const forms = [
            "M10,10 L90,30 L50,90 Z",
            "M10,90 L30,50 L50,80 L70,50 L90,90",
            "M10,10 L90,10 L90,90 L10,90 Z",
            "M50,10 L90,50 L50,90 L10,50 Z"
        ];

        const newConstellations = Array.from({ length: 4 }).map((_, i) => ({
            id: i,
            top: `${10 + Math.random() * 70}%`,
            left: `${10 + Math.random() * 70}%`,
            scale: 0.6 + Math.random() * 0.8,
            path: forms[i % forms.length],
            rotation: Math.floor(Math.random() * 360),
            delay: `${i * 3}s`
        }));
        setConstellations(newConstellations);
    }, []);

    return (
        <div className="starry-background">
            {/* Stars */}
            {stars.map((star) => (
                <div
                    key={star.id}
                    className="star"
                    style={{
                        top: star.top,
                        left: star.left,
                        width: star.size,
                        height: star.size,
                        animationDuration: star.animationDuration,
                        animationDelay: star.animationDelay,
                    }}
                />
            ))}

            {/* Constellations */}
            {constellations.map((c) => (
                <div
                    key={c.id}
                    className="constellation-wrapper"
                    style={{
                        top: c.top,
                        left: c.left,
                        transform: `scale(${c.scale}) rotate(${c.rotation}deg)`,
                        animationDelay: c.delay
                    }}
                >
                    <svg width="120" height="120" viewBox="0 0 100 100" className="constellation-svg">
                        <path
                            d={c.path}
                            className="constellation-path"
                            style={{ animationDelay: c.delay }}
                        />
                        {/* Tech Nodes at corners */}
                        <circle cx="10" cy="10" r="1.5" className="node" />
                        <circle cx="90" cy="90" r="1.5" className="node" />
                        <circle cx="50" cy="50" r="1.5" className="node" />
                    </svg>
                </div>
            ))}
        </div>
    );
}
