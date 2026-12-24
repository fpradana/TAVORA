import React from 'react';import {UnifiedGate,Recovery} from '../../src/unified-ui';
export default function Screen(){return <UnifiedGate roles={['CASH', 'WAIT', 'KIT', 'SUP']}><Recovery/></UnifiedGate>}
