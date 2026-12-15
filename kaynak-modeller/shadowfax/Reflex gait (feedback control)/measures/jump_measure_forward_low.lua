-- SCONE script for a high-jump measure.
function init( model )
	-- global variable to keep track of highest position so far
	fitness = 0
end

function update( model )
	-- stop simulation if model com is too low
	if model:com_pos().y < 0.7 then
		return true -- terminate the simulation
	else
		return false -- keep simulating
	end
end

function result( model )
	-- this is called at the end of the simulation
	fitness = 1000
	for i = 2, model:body_count() do
		local dist = model:body( i ):com_pos().x
		if dist < fitness then
			fitness = dist
		end
	end
	
	-- penalize tilt
	local pos = 0 --model:find_dof("pelvis_tilt"):position()
	if pos > 0.1 then
		fitness = fitness - pos
	elseif pos < -0.1 then
		fitness = fitness + pos
	end
	
	return fitness
end

function store_data( frame )
	-- store some values for analysis
	-- frame:set_value( "fitness", fitness )
end
